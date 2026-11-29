import type { App, FlowToken } from "homey";
import { DateTime } from "luxon";
import iCal, { type CalendarComponent, type CalendarResponse } from "node-ical";
import { filterDeletedCalendarsEvents } from "../lib/filter-deleted-calendars-events.js";
import { filterUpdatedCalendars } from "../lib/filter-updated-calendars.js";
import {
  generateNextEventTokens,
  generatePerCalendarTokens,
  generateTokens
} from "../lib/generate-token-configuration.js";
import { getActiveEvents } from "../lib/get-active-events.js";
import { getAllValuesOrIncludedOnly } from "../lib/get-all-values-or-included-only.js";
import { getEventUids } from "../lib/get-event-uids.js";
import { getNewEvents } from "../lib/get-new-events.js";
import { parseIncludeOnlyPattern } from "../lib/include-only-pattern.js";
import { getLocalActiveEvents, getLocalEvents, saveLocalEvents } from "../lib/local-events.js";
import { getZonedDateTime } from "../lib/luxon-fns";
import { sortCalendarsEvents } from "../lib/sort-calendars.js";
import type {
  Calendar,
  CalendarEvent,
  CalendarEventExtended,
  CalendarEventUid,
  CalendarMetaData,
  IcalSettingEntry,
  IncludeOnlyPattern,
  IncludeOnlyPatternParseResult,
  LocalEvent,
  LocalJsonEvent
} from "../types/IcalCalendar.type";
import type { SettingEventLimit, VariableManagement } from "../types/VariableMgmt.type";
import { getFilteredIcsContent } from "./get-filtered-ics-content.js";

import {
  triggerChangedCalendars,
  triggerDeletedCalendarsEvents,
  triggerEvents,
  triggerSynchronizationError
} from "./trigger-cards.js";

const getPreviousCalendar = (variableMgmt: VariableManagement, name: string): Calendar | null => {
  const previousCalendar: Calendar | undefined = variableMgmt.calendars?.find((cal: Calendar) => cal.name === name);
  if (!previousCalendar) {
    return null;
  }

  return { name, events: previousCalendar.events.filter((event: CalendarEvent) => !event.local) };
};

// a failed calendar keeps its previous events, so its metadata must report those as well
const getPreviousEventCount = (variableMgmt: VariableManagement, name: string): number =>
  getPreviousCalendar(variableMgmt, name)?.events.length ?? 0;

const getWorkTime = (start: Date, end: Date): string => {
  const seconds: number = (end.getTime() - start.getTime()) / 1000;
  if (seconds > 60) {
    return `${seconds / 60} minutes`;
  }

  return `${seconds} seconds`;
};

export const getEvents = async (
  app: App,
  variableMgmt: VariableManagement,
  reregisterCalendarTokens: boolean = false
): Promise<string[]> => {
  if (!variableMgmt) {
    app.error("[ERROR] getEvents: Variable management initialization failed. App halted!");
    throw new Error("Variable management initialization failed");
  }

  variableMgmt.gettingEventsRunning = true;

  // errors to return
  const errors: string[] = [];

  try {
    // get URI from settings
    const calendars: IcalSettingEntry[] | null = app.homey.settings.get(
      variableMgmt.setting.icalUris
    ) as IcalSettingEntry[];

    // calendars not entered in settings page yet
    if (!calendars || calendars.length === 0) {
      app.log("[WARN] getEvents: Calendars has not been set in Settings yet");

      if (variableMgmt.jobs.update) {
        app.log(`getEvents: Next update in UTC: ${variableMgmt.jobs.update.nextRun()}`);
      }

      return [];
    }

    // is debug logAllEvents activated
    const logAllEvents: boolean =
      (app.homey.settings.get(variableMgmt.setting.logAllEvents) as boolean | null) ?? false;
    // get event limit from settings or use the default
    const eventLimit: SettingEventLimit =
      (app.homey.settings.get(variableMgmt.setting.eventLimit) as SettingEventLimit) ||
      variableMgmt.setting.eventLimitDefault;
    const oldCalendarsUidsStorage: string | null =
      (app.homey.settings.get(variableMgmt.storage.eventUids) as string) || null;
    const oldCalendarsUids: CalendarEventUid[] =
      oldCalendarsUidsStorage && oldCalendarsUidsStorage.length > 0
        ? (JSON.parse(oldCalendarsUidsStorage) as CalendarEventUid[])
        : [];
    app.log("getEvents: oldCalendarsUids --", oldCalendarsUids.length);
    const calendarsEvents: Calendar[] = [];
    const calendarsMetadata: CalendarMetaData[] = [];

    // get ical events
    app.log(`getEvents: Getting ${calendars.length} calendars in timezone '${app.homey.clock.getTimezone()}'`);
    if (logAllEvents) {
      app.log("getEvents: Debug - logAllEvents active");
    }
    const retrieveCalendarsStart: Date = new Date();

    for (let i: number = 0; i < calendars.length; i++) {
      const { name } = calendars[i];
      let { uri } = calendars[i];
      if (uri === "") {
        app.log(`[WARN] getEvents: Calendar '${name}' has empty uri. Skipping...`);
        continue;
      }

      // stored settings are untrusted: validate here so the filter only ever sees known types/properties
      const includeOnlyPatternResult: IncludeOnlyPatternParseResult = parseIncludeOnlyPattern(
        calendars[i].includeOnlyPatternType,
        calendars[i].includeOnlyPatternProperty,
        calendars[i].includeOnlyPatternText
      );
      if (!includeOnlyPatternResult.ok) {
        app.log(
          `[WARN] getEvents: Calendar '${name}': ${includeOnlyPatternResult.error}. Include only filter is ignored and all events are imported`
        );
      }
      const includeOnlyPattern: IncludeOnlyPattern | null = includeOnlyPatternResult.ok
        ? includeOnlyPatternResult.value
        : null;

      if (!/(http|https|webcal):\/\/.+/gi.exec(uri)) {
        app.log(`[WARN] getEvents: Uri for calendar '${name}' is invalid. Skipping...`);
        const failed: string = `Uri for calendar '${name}' is invalid. Missing "http://", "https://" or "webcal://"`;
        calendars[i] = {
          ...calendars[i],
          uri,
          failed
        };
        errors.push(failed);
        app.homey.settings.set(variableMgmt.setting.icalUris, calendars);
        app.log(`[WARN] getEvents: Added 'error' setting value to calendar '${name}' : ${failed}`);
        try {
          await triggerSynchronizationError({
            app,
            variableMgmt,
            calendar: name,
            error: calendars[i].failed as string
          });
        } catch (error) {
          app.error(`[ERROR] getEvents: Failed to trigger synchronization error for calendar '${name}' ->`, error);
        }
        continue;
      }

      if (/webcal:\/\//gi.exec(uri)) {
        uri = uri.replace(/webcal:\/\//gi, "https://");
        app.log(`getEvents: Calendar '${name}': webcal:// found and replaced with https://`);
        calendars[i] = {
          ...calendars[i],
          uri
        };
        app.homey.settings.set(variableMgmt.setting.icalUris, calendars);
      }

      app.log(`getEvents: Getting events (${eventLimit.value} ${eventLimit.type} ahead) for calendar`, name, uri);
      const retrieveCalendarStart: Date = new Date();

      let data: CalendarResponse | null = null;
      try {
        const filteredIcsContent: string = await getFilteredIcsContent(app, uri, eventLimit);
        data = await iCal.async.parseICS(filteredIcsContent);
      } catch (error) {
        app.error(`[ERROR] getEvents: Failed to get events for calendar '${name}' with uri '${uri}' ->`, error);
        const errorString: string | undefined = error instanceof Error ? error.message : undefined;

        errors.push(`Failed to get events for calendar '${name}' with uri '${uri}' -> (${errorString})`);

        try {
          await triggerSynchronizationError({ app, variableMgmt, calendar: name, error: error as Error | string });
        } catch (triggerError) {
          app.error(
            `[ERROR] getEvents: Failed to trigger synchronization error for calendar '${name}' ->`,
            triggerError
          );
        }

        calendarsMetadata.push({
          name,
          eventCount: getPreviousEventCount(variableMgmt, name),
          lastFailedSync: getZonedDateTime(DateTime.now(), app.homey.clock.getTimezone()).toISO()
        });

        // set a failed setting value to show an error message on settings page
        calendars[i] = {
          ...calendars[i],
          uri,
          failed: errorString
        };
        app.homey.settings.set(variableMgmt.setting.icalUris, calendars);
        app.log(`[WARN] getEvents: Added 'error' setting value to calendar '${name}'`);
      }

      if (data) {
        // remove failed setting if it exists for calendar
        if (calendars[i].failed) {
          const { failed: _failed, ...calendarWithoutFailed } = calendars[i];
          calendars[i] = {
            ...calendarWithoutFailed,
            uri
          };
          app.homey.settings.set(variableMgmt.setting.icalUris, calendars);
          app.log(`getEvents: Removed 'error' setting value from calendar '${name}'`);
        }

        const dataValues: (CalendarComponent | undefined)[] = Object.values(data);
        const retrieveCalendarEnd: Date = new Date();

        try {
          app.log(
            `getEvents: Events for calendar '${name}' retrieved. Total entry count for calendar: ${dataValues.length}. Time used: ${getWorkTime(retrieveCalendarStart, retrieveCalendarEnd)}`
          );

          const allValuesOrIncludedOnly: (CalendarComponent | undefined)[] = getAllValuesOrIncludedOnly(
            app,
            dataValues,
            includeOnlyPattern
          );
          const getAllValuesOrIncludedOnlyEnd: Date = new Date();
          if (includeOnlyPattern !== null) {
            app.log(
              `getEvents: Only included events for calendar '${name}' retrieved. Included entry count for calendar: ${allValuesOrIncludedOnly.length}. Time used: ${getWorkTime(retrieveCalendarEnd, getAllValuesOrIncludedOnlyEnd)}`
            );
          }

          const activeEvents: CalendarEvent[] = await getActiveEvents({
            app,
            variableMgmt,
            timezone: app.homey.clock.getTimezone(),
            data: allValuesOrIncludedOnly,
            eventLimit,
            calendarName: name,
            logAllEvents
          });

          // make sure V8 can GC everything related to the calendar data
          data = null;
          dataValues.length = 0;
          allValuesOrIncludedOnly.length = 0;

          app.log(
            `getEvents: Active events for calendar '${name}' updated. Event count: ${activeEvents.length}. Time used: ${getWorkTime(getAllValuesOrIncludedOnlyEnd, new Date())}`
          );
          calendarsEvents.push({ name, events: activeEvents });
          calendarsMetadata.push({
            name,
            eventCount: activeEvents.length,
            lastSuccessfullSync: getZonedDateTime(DateTime.now(), app.homey.clock.getTimezone()).toISO()
          });
        } catch (error) {
          app.error(
            `[ERROR] getEvents: Failed to get allOrIncludedOnly events or active events for calendar '${name}'. Time used: ${getWorkTime(retrieveCalendarEnd, new Date())} ->`,
            error
          );
          const errorString: string | undefined = error instanceof Error ? error.message : undefined;
          errors.push(`Failed to get active events for calendar '${name}' : ${errorString})`);

          try {
            await triggerSynchronizationError({ app, variableMgmt, calendar: name, error: error as Error | string });
          } catch (triggerError) {
            app.error(
              `[ERROR] getEvents: Failed to trigger synchronization error for calendar '${name}' ->`,
              triggerError
            );
          }
          calendarsMetadata.push({
            name,
            eventCount: getPreviousEventCount(variableMgmt, name),
            lastFailedSync: getZonedDateTime(DateTime.now(), app.homey.clock.getTimezone()).toISO()
          });

          // set a failed setting value to show an error message on settings page
          calendars[i] = {
            ...calendars[i],
            uri,
            failed: errorString
          };
          app.homey.settings.set(variableMgmt.setting.icalUris, calendars);
          app.log(`[WARN] getEvents: Added 'error' setting value to calendar '${name}'`);

          if (!calendarsEvents.find((cal: Calendar) => cal.name === name)) {
            const previousCalendar: Calendar | null = getPreviousCalendar(variableMgmt, name);
            if (previousCalendar) {
              calendarsEvents.push(previousCalendar);
              app.log(
                `getEvents: Calendar '${name}' do have ${previousCalendar.events.length} events which will be kept as is until next successful synchronization!`
              );
            }
          }
        }
      } else {
        app.log(
          `[WARN] getEvents: Calendar '${name}' not reachable! Giving up... Time used: ${getWorkTime(retrieveCalendarStart, new Date())}`
        );

        const previousCalendar: Calendar | null = getPreviousCalendar(variableMgmt, name);
        if (previousCalendar) {
          calendarsEvents.push(previousCalendar);
          app.log(
            `[WARN] getEvents: Calendar '${name}' do have ${previousCalendar.events.length} events which will be kept as is until next successful synchronization!`
          );
        }
      }
    }

    try {
      if (variableMgmt.calendars && variableMgmt.calendars.length > 0 && calendarsEvents.length > 0) {
        const updatedCalendars: Calendar[] = filterUpdatedCalendars({
          app,
          variableMgmt,
          oldCalendars: variableMgmt.calendars,
          newCalendars: calendarsEvents
        });
        await triggerChangedCalendars(app, variableMgmt, updatedCalendars);
      }
    } catch (error) {
      app.error("[ERROR] getEvents: Failed to filter/trigger changed calendars ->", error);

      try {
        await triggerSynchronizationError({
          app,
          variableMgmt,
          calendar: "Changed calendars",
          error: error as Error | string
        });
      } catch (triggerError) {
        app.error("[ERROR] getEvents: Failed to trigger synchronization error for changed calendars ->", triggerError);
      }
    }

    try {
      if (variableMgmt.calendars && variableMgmt.calendars.length > 0 && calendarsEvents.length > 0) {
        const deletedCalendarsEvents: Calendar[] = filterDeletedCalendarsEvents({
          app,
          oldCalendars: variableMgmt.calendars,
          newCalendars: calendarsEvents
        });
        await triggerDeletedCalendarsEvents(app, variableMgmt, deletedCalendarsEvents);
      }
    } catch (error) {
      app.error("[ERROR] getEvents: Failed to filter/trigger deleted calendars ->", error);

      try {
        await triggerSynchronizationError({
          app,
          variableMgmt,
          calendar: "Deleted calendars events",
          error: error as Error | string
        });
      } catch (triggerError) {
        app.error("[ERROR] getEvents: Failed to trigger synchronization error for deleted calendars ->", triggerError);
      }
    }

    const newCalendarsUids: CalendarEventUid[] = getEventUids(calendarsEvents);
    app.log("getEvents: newCalendarsUids --", newCalendarsUids.length);
    const newlyAddedEvents: CalendarEventExtended[] = getNewEvents({
      timezone: app.homey.clock.getTimezone(),
      oldCalendarsUids,
      newCalendarsUids,
      calendarsEvents,
      app
    });
    app.log("getEvents: newlyAddedEvents --", newlyAddedEvents.length);
    for await (const event of newlyAddedEvents) {
      await triggerEvents(app, variableMgmt, app.homey.clock.getTimezone(), {
        calendarName: event.calendarName,
        event,
        triggerId: "event_added"
      });
      await triggerEvents(app, variableMgmt, app.homey.clock.getTimezone(), {
        calendarName: event.calendarName,
        event,
        triggerId: "event_added_calendar",
        state: { calendarName: event.calendarName }
      });
    }
    app.homey.settings.set(variableMgmt.storage.eventUids, JSON.stringify(newCalendarsUids));

    // get local events (only the ones that are not started yet or is ongoing)
    const localEventsJSON: string | null = app.homey.settings.get(variableMgmt.storage.localEvents);
    const localEvents: LocalJsonEvent[] = getLocalEvents(
      app,
      localEventsJSON,
      app.homey.clock.getTimezone(),
      logAllEvents
    );
    variableMgmt.localEvents = getLocalActiveEvents({
      timezone: app.homey.clock.getTimezone(),
      events: localEvents,
      eventLimit,
      app,
      logAllEvents
    });

    // save local events returned
    saveLocalEvents(app, variableMgmt, variableMgmt.localEvents);

    // add local events to the correct calendar
    variableMgmt.localEvents.forEach((event: LocalEvent) => {
      const calendar: Calendar | undefined = calendarsEvents.find((c: Calendar) => c.name === event.calendar);
      const calendarEvent: CalendarEvent = event;
      if (calendar) {
        calendar.events.push(calendarEvent);
      }
    });

    // make sure old events are gone
    variableMgmt.calendars = undefined;
    // add newly found events
    variableMgmt.calendars = sortCalendarsEvents(calendarsEvents);
    const allEventCount: number = variableMgmt.calendars.reduce((curr: number, acu: Calendar) => {
      curr += acu.events.length;
      return curr;
    }, 0);
    app.log(
      `getEvents: All events count: ${allEventCount}. Time used: ${getWorkTime(retrieveCalendarsStart, new Date())}`
    );
    app.homey.settings.set(variableMgmt.storage.calendarsMetadata, JSON.stringify(calendarsMetadata));

    if (reregisterCalendarTokens) {
      // unregister calendar tokens
      if (variableMgmt.calendarTokens.length > 0) {
        app.log("getEvents: Calendar tokens starting to flush");
        await Promise.all(
          variableMgmt.calendarTokens.map(async (tokenId: string) => {
            try {
              const token: FlowToken = app.homey.flow.getToken(tokenId);
              if (token) {
                app.log(`getEvents: Calendar token '${token.id}' starting to flush`);
                return token.unregister();
              }

              app.log(`[WARN] getEvents: Calendar token '${tokenId}' not found`);
              return Promise.resolve();
            } catch (ex) {
              app.error(`[ERROR] getEvents: Failed to get calendar token '${tokenId}' ->`, ex);
            }
          })
        );
        variableMgmt.calendarTokens = [];
        app.log("getEvents: Calendar tokens flushed");
      }

      // unregister next event with tokens
      if (variableMgmt.nextEventWithTokens.length > 0) {
        app.log("getEvents: Next event with tokens starting to flush");
        await Promise.all(
          variableMgmt.nextEventWithTokens.map(async (tokenId: string) => {
            try {
              const token: FlowToken = app.homey.flow.getToken(tokenId);
              if (token) {
                app.log(`getEvents: Next event with token '${tokenId}' starting to flush`);
                return token.unregister();
              }

              app.log(`[WARN] getEvents: Next event with token '${tokenId}' not found`);
              return Promise.resolve();
            } catch (ex) {
              app.error(`[ERROR] getEvents: Failed to get next event with token '${tokenId}' ->`, ex);
            }
          })
        );
        variableMgmt.nextEventWithTokens = [];
        app.log("getEvents: Next event with tokens flushed");
      }

      // get settings for adding extra tokens
      const nextEventTokensPerCalendar: boolean =
        (app.homey.settings.get(variableMgmt.setting.nextEventTokensPerCalendar) as boolean) || false;

      // register calendar tokens
      if (variableMgmt.calendars && variableMgmt.calendars.length > 0) {
        await Promise.all(
          variableMgmt.calendars.map(async (calendar: Calendar) => {
            if (!variableMgmt) {
              app.error(
                `[ERROR] getEvents: Variable management initialization failed. Calendar '${calendar.name}' won't be used!`
              );
              return Promise.resolve();
            }

            // register today's and tomorrow's events pr calendar
            await Promise.all(
              generateTokens(app, variableMgmt, calendar.name).map(
                async ({ id, type, title }: { id: string; type: FlowToken.FlowTokenType; title: string }) => {
                  try {
                    if (!variableMgmt) {
                      app.error(
                        `[ERROR] getEvents: Variable management initialization failed. Calendar token '${id}' won't be created!`
                      );
                      return Promise.resolve();
                    }

                    const token: FlowToken = await app.homey.flow.createToken(id, { type, title, value: "" });
                    if (token) {
                      variableMgmt.calendarTokens.push(id);
                      app.log(`getEvents: Created calendar token '${id}'`);
                      return Promise.resolve();
                    }

                    app.log(`[WARN] getEvents: Calendar token '${id}' not created`);
                  } catch (ex) {
                    app.error(`[ERROR] getEvents: Failed to create calendar token '${id}' ->`, ex);
                  }
                  return Promise.resolve();
                }
              )
            );

            // register next event title, next event start, next event start time, next event end date and next event end time pr calendar
            if (nextEventTokensPerCalendar) {
              await Promise.all(
                generatePerCalendarTokens(app, variableMgmt, calendar.name).map(
                  async ({ id, type, title }: { id: string; type: FlowToken.FlowTokenType; title: string }) => {
                    try {
                      if (!variableMgmt) {
                        app.error(
                          `[ERROR] getEvents: Variable management initialization failed. Per calendar token '${id}' won't be created!`
                        );
                        return Promise.resolve();
                      }

                      const token: FlowToken = await app.homey.flow.createToken(id, { type, title, value: "" });
                      if (token) {
                        variableMgmt.calendarTokens.push(id);
                        app.log(`getEvents: Created per calendar token '${id}'`);
                        return Promise.resolve();
                      }

                      app.log(`[WARN] getEvents: Per calendar token '${id}' not created`);
                    } catch (ex) {
                      app.error(`[ERROR] getEvents: Failed to create per calendar token '${id}' ->`, ex);
                    }
                    return Promise.resolve();
                  }
                )
              );
            }
          })
        );

        // register next event with text tokens
        variableMgmt.nextEventWithTokens = [];
        for await (const { id, type, title } of generateNextEventTokens(app, variableMgmt)) {
          try {
            const token: FlowToken = await app.homey.flow.createToken(id, { type, title, value: "" });
            if (token) {
              variableMgmt.nextEventWithTokens.push(id);
              app.log(`getEvents: Created next event with token '${id}'`);
              continue;
            }

            app.log(`[WARN] getEvents: Next event with token '${id}' not created`);
          } catch (ex) {
            app.error(`[ERROR] getEvents: Failed to create next event with token '${id}' ->`, ex);
          }
        }
      }
    }

    if (variableMgmt.jobs.update) {
      app.log(`getEvents: Next update in UTC: ${variableMgmt.jobs.update.nextRun()}`);
    }
  } finally {
    variableMgmt.gettingEventsRunning = false;
    variableMgmt.gettingEventsLastRun = new Date();
  }

  return errors;
};
