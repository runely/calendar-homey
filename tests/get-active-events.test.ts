import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import type { DateTime } from "luxon";

import nodeIcal, { type CalendarComponent, type CalendarResponse, type DateWithTimeZone, type VEvent } from "node-ical";

import { getActiveEvents } from "../lib/get-active-events.js";
import { getDateTime } from "../lib/luxon-fns.js";
import { varMgmt } from "../lib/variable-management";
import locale from "../locales/en.json";

import type {
  CalendarEvent,
  IncludeOnlyPattern,
  IncludeOnlyPatternProperty,
  IncludeOnlyPatternType
} from "../types/IcalCalendar.type";
import type { SettingEventLimit } from "../types/VariableMgmt.type";

import { constructedApp } from "./lib/construct-app.js";

type IncludedEventsAndUids = [CalendarEvent[], string[]];

const getDateTimeTomorrow = (hour: number): string => {
  const now: DateTime<true> | null = getDateTime(constructedApp, new Date(), undefined, "UTC", false, false);
  if (!now) {
    throw new Error("Failed to construct DateTime for tomorrow");
  }

  return now
    .plus({ day: 1 })
    .set({ hour })
    .set({ minute: 0 })
    .set({ second: 0 })
    .set({ millisecond: 0 })
    .toISO({ format: "basic" })
    .split(".")[0];
};

const getDateTimeForNearestSundayInTheFuture = (): string => {
  const now: DateTime<true> | null = getDateTime(constructedApp, new Date(), undefined, "UTC", false, false);
  if (!now) {
    throw new Error("Failed to construct DateTime for nearest Sunday in the future");
  }

  const daysToAddForNearestSunday: number = 7 - now.weekday;
  return now
    .plus({ day: daysToAddForNearestSunday })
    .set({ hour: 3 })
    .set({ minute: 0 })
    .set({ second: 0 })
    .set({ millisecond: 0 })
    .toISO({ format: "basic" })
    .split(".")[0];
};

const recurrenceEventSummaryForHidden6: string = "Kommer denne med da tro? Eller den opprinnelige?";

const recurrenceEventForHidden6: string = `
BEGIN:VEVENT
DTSTART;TZID=Europe/Oslo:${getDateTimeTomorrow(17)}
DTEND;TZID=Europe/Oslo:${getDateTimeTomorrow(19)}
DTSTAMP:20210402T080546Z
UID:hidden6
RECURRENCE-ID;TZID=Europe/Oslo:${getDateTimeForNearestSundayInTheFuture()}
CREATED:20210102T233239Z
DESCRIPTION:
LAST-MODIFIED:20210318T190636Z
LOCATION:ThatOne
SEQUENCE:1
STATUS:CONFIRMED
SUMMARY:${recurrenceEventSummaryForHidden6}
TRANSP:OPAQUE
END:VEVENT
`;

const getCalendarDataWithRecurrenceEvent = (
  path: string,
  recurrenceEvent: string
): (CalendarComponent | undefined)[] => {
  const rawData: string = readFileSync(path, "utf8");
  const rawDataWithRecurrenceEvent: string = rawData.replace("END:VCALENDAR", `${recurrenceEvent}\nEND:VCALENDAR`);

  return Object.values(nodeIcal.sync.parseICS(rawDataWithRecurrenceEvent));
};

const data: (CalendarComponent | undefined)[] = getCalendarDataWithRecurrenceEvent(
  "./tests/data/calendar.ics",
  recurrenceEventForHidden6
); //Object.values(nodeIcal.sync.parseFile("./tests/data/calendar.ics"));
const invalidTimezone: CalendarResponse = nodeIcal.sync.parseFile("./tests/data/calendar-invalid-timezone.ics");

const eventLimit: SettingEventLimit = {
  value: "3",
  type: "weeks"
};

const localTimeZone: string = "UTC";

constructedApp.homey.__ = () => locale.locale.luxon;
constructedApp.homey.settings.get = () => undefined;

varMgmt.hitCount.data = "";

const getIncludedEventsAndUids = async (
  calendarData: (CalendarComponent | undefined)[] = data,
  property: IncludeOnlyPatternProperty | undefined = undefined,
  type: IncludeOnlyPatternType | undefined = undefined,
  text: string | undefined = undefined
): Promise<IncludedEventsAndUids> => {
  let includeOnlyPattern: IncludeOnlyPattern | null = null;
  if (property !== undefined && type !== undefined && text !== undefined) {
    includeOnlyPattern = {
      property,
      type,
      text
    };
  }

  const activeEvents: CalendarEvent[] = await getActiveEvents({
    app: constructedApp,
    variableMgmt: varMgmt,
    timezone: localTimeZone,
    data: calendarData,
    eventLimit,
    calendarName: "WithPattern",
    logAllEvents: false,
    includeOnlyPattern
  });

  return [activeEvents, activeEvents.map((event: CalendarEvent) => event.uid)];
};

describe("getActiveEvents returns an array", async () => {
  await test("Where all events has a unique uid", async () => {
    const [activeEvents, _]: IncludedEventsAndUids = await getIncludedEventsAndUids();

    const onceAWeekEvents: CalendarEvent[] = activeEvents.filter(
      (event: CalendarEvent) => event.summary === "OnceAWeek"
    );
    const alwaysOngoingEvents: CalendarEvent[] = activeEvents.filter(
      (event: CalendarEvent) => event.summary === "AlwaysOngoing"
    );

    assert.strictEqual(
      onceAWeekEvents.filter((event: CalendarEvent) => event.uid === `hidden_${event.start.toISODate()}`).length,
      onceAWeekEvents.length
    );

    assert.strictEqual(
      alwaysOngoingEvents.filter((event: CalendarEvent) => event.uid === `hidden2_${event.start.toISODate()}`).length,
      alwaysOngoingEvents.length
    );
  });
});

describe("getActiveEvents filter out", () => {
  test('Events where "DTSTART" is missing', async () => {
    const dataNoStart: (CalendarComponent | undefined)[] = Object.values(
      nodeIcal.sync.parseFile("./tests/data/calendar-missing-start.ics")
    );
    const [activeEvents, _]: IncludedEventsAndUids = await getIncludedEventsAndUids(dataNoStart);

    assert.strictEqual(
      dataNoStart.filter((event: CalendarComponent | undefined) => event?.type === "VEVENT").length,
      1
    );
    assert.strictEqual(activeEvents.length, 0);
  });
});

describe('When "DTEND" is missing', () => {
  test('"DTEND" is set to "DTSTART" by "node-ical"', () => {
    const dataNoEnd: CalendarResponse = nodeIcal.sync.parseFile("./tests/data/calendar-missing-end.ics");
    const dataNoEndEvent: VEvent = dataNoEnd["noEnd"] as VEvent;
    const { start, end } = dataNoEndEvent;

    const eventEnd: DateWithTimeZone = end ?? start;

    assert.strictEqual(start.toISOString(), eventEnd.toISOString());
  });
});

describe('When "SUMMARY" is missing', () => {
  test('"SUMMARY" is set as undefined by "node-ical"', () => {
    const dataNoSummary = nodeIcal.sync.parseFile("./tests/data/calendar-missing-summary.ics");
    const dataNoSummaryEvent: VEvent = dataNoSummary["noSummary"] as VEvent;
    const { summary } = dataNoSummaryEvent;

    assert.strictEqual(summary, undefined);
  });
});

describe('When "TZID" is missing', async () => {
  await test("on an event, zoneName should be timezone used on system", async () => {
    const [dataNoTzId, _]: IncludedEventsAndUids = await getIncludedEventsAndUids(
      Object.values(nodeIcal.sync.parseFile("./tests/data/calendar-missing-timezone.ics"))
    );

    // recurring event
    const dataNoTzIdRecurringEvent: CalendarEvent | undefined = dataNoTzId.find(
      (event: CalendarEvent) => event.summary === "RecurringNoTzid"
    );

    assert.ok(dataNoTzIdRecurringEvent !== undefined);
    assert.strictEqual(dataNoTzIdRecurringEvent.start.zoneName, localTimeZone);

    // regular event
    const dataNoTzIdRegularEvent: CalendarEvent | undefined = dataNoTzId.find(
      (event: CalendarEvent) => event.summary === "RegularNoTzid"
    );

    assert.ok(dataNoTzIdRegularEvent !== undefined);
    assert.strictEqual(dataNoTzIdRegularEvent.start.zoneName, localTimeZone);
  });
});

describe('Invalid timezone should have been replaced by "node-ical"', () => {
  for (const event of Object.values(invalidTimezone)) {
    if (event?.type !== "VEVENT") {
      continue;
    }

    test(`"${event.summary}" should have its start TZ replaced from "${event.summary}" to a valid timezone ("${event.start.tz}")`, () => {
      assert.ok(!(event.start.tz === event.summary));
    });

    const eventEnd: DateWithTimeZone = event.end ?? event.start;

    test(`"${event.summary}" should have its end TZ replaced from "${event.summary}" to a valid timezone ("${eventEnd.tz}")`, () => {
      assert.ok(!(eventEnd.tz === event.summary));
    });
  }
});

describe("getActiveEvents returns", async () => {
  await test("all events when no include pattern is given", async () => {
    const [events, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids();

    // NOTE: Make sure that an overriden recurrence, which has set a new summary, is synced in with correct summary
    const recurrenceEvent: CalendarEvent | undefined = events.find(
      (event: CalendarEvent) => event.summary === recurrenceEventSummaryForHidden6
    );

    assert.equal(uids.length, 28);
    assert.ok(
      uids.every(
        (uid: string) =>
          uid.startsWith("hidden_") ||
          uid.startsWith("hidden2_") ||
          uid.startsWith("hidden4_") ||
          uid.startsWith("hidden5_") ||
          uid.startsWith("hidden6_") ||
          uid.startsWith("hidden7-noSummary-noDescription-noLocation_")
      )
    );
    assert.notEqual(recurrenceEvent, undefined);
  });

  await describe("events where 'includes' pattern", async () => {
    await test("by summary", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(data, "summary", "includes", "Summary");

      assert.equal(uids.length, 5);
      assert.ok(uids.every((uid: string) => uid.startsWith("hidden4_")));
    });

    await test("by description", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(
        data,
        "description",
        "includes",
        "Summary"
      );

      assert.equal(uids.length, 0);
    });

    await test("by location", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(data, "location", "includes", "Summary");

      assert.equal(uids.length, 0);
    });
  });

  await describe("events where 'not-includes' pattern", async () => {
    await test("by summary", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(
        data,
        "summary",
        "not-includes",
        "Summary"
      );

      assert.equal(uids.length, 23);
      assert.ok(
        uids.every(
          (uid: string) =>
            uid.startsWith("hidden_") ||
            uid.startsWith("hidden2_") ||
            uid.startsWith("hidden3_") ||
            uid.startsWith("hidden5_") ||
            uid.startsWith("hidden6_") ||
            uid.startsWith("hidden7-noSummary-noDescription-noLocation_")
        )
      );
    });

    await test("by description", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(
        data,
        "description",
        "not-includes",
        "ThisOne"
      );

      assert.equal(uids.length, 23);
      assert.ok(
        uids.every(
          (uid: string) =>
            uid.startsWith("hidden_") ||
            uid.startsWith("hidden2_") ||
            uid.startsWith("hidden3_") ||
            uid.startsWith("hidden4_") ||
            uid.startsWith("hidden6_") ||
            uid.startsWith("hidden7-noSummary-noDescription-noLocation_")
        )
      );
    });

    await test("by location", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(
        data,
        "location",
        "not-includes",
        "ThisOne"
      );

      assert.equal(uids.length, 24);
      assert.ok(
        uids.every(
          (uid: string) =>
            uid.startsWith("hidden_") ||
            uid.startsWith("hidden2_") ||
            uid.startsWith("hidden3_") ||
            uid.startsWith("hidden4_") ||
            uid.startsWith("hidden5_") ||
            uid.startsWith("hidden6_") ||
            uid.startsWith("hidden7-noSummary-noDescription-noLocation_")
        )
      );
    });
  });

  await describe("events where 'equals' pattern", async () => {
    await test("by summary", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(data, "summary", "equals", "Summary");

      assert.equal(uids.length, 0);
    });

    await test("by description", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(data, "description", "equals", "ThisOne");

      assert.equal(uids.length, 5);
      assert.ok(uids.every((uid: string) => uid.startsWith("hidden5_")));
    });

    await test("by location", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(data, "location", "equals", "ThisOne");

      assert.equal(uids.length, 4);
      assert.ok(uids.every((uid: string) => uid.startsWith("hidden6_")));
    });
  });

  await describe("events where 'not-equals' pattern", async () => {
    await test("by summary", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(data, "summary", "not-equals", "Summary");

      assert.equal(uids.length, 28);
      assert.ok(
        uids.every(
          (uid: string) =>
            uid.startsWith("hidden_") ||
            uid.startsWith("hidden2_") ||
            uid.startsWith("hidden3_") ||
            uid.startsWith("hidden4_") ||
            uid.startsWith("hidden5_") ||
            uid.startsWith("hidden6_") ||
            uid.startsWith("hidden7-noSummary-noDescription-noLocation_")
        )
      );
    });

    await test("by description", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(
        data,
        "description",
        "not-equals",
        "ThisOne"
      );

      assert.equal(uids.length, 23);
      assert.ok(
        uids.every(
          (uid: string) =>
            uid.startsWith("hidden_") ||
            uid.startsWith("hidden2_") ||
            uid.startsWith("hidden3_") ||
            uid.startsWith("hidden4_") ||
            uid.startsWith("hidden6_") ||
            uid.startsWith("hidden7-noSummary-noDescription-noLocation_")
        )
      );
    });

    await test("by location", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(
        data,
        "location",
        "not-equals",
        "ThisOne"
      );

      assert.equal(uids.length, 24);
      assert.ok(
        uids.every(
          (uid: string) =>
            uid.startsWith("hidden_") ||
            uid.startsWith("hidden2_") ||
            uid.startsWith("hidden3_") ||
            uid.startsWith("hidden4_") ||
            uid.startsWith("hidden5_") ||
            uid.startsWith("hidden6_") ||
            uid.startsWith("hidden7-noSummary-noDescription-noLocation_")
        )
      );
    });
  });

  await describe("events where 'starts-with' pattern", async () => {
    await test("by summary", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(
        data,
        "summary",
        "starts-with",
        "Summary"
      );

      assert.equal(uids.length, 0);
    });

    await test("by description", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(
        data,
        "description",
        "starts-with",
        "ThisOne"
      );

      assert.equal(uids.length, 5);
      assert.ok(uids.every((uid: string) => uid.startsWith("hidden5_")));
    });

    await test("by location", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(
        data,
        "location",
        "starts-with",
        "ThisOne"
      );

      assert.equal(uids.length, 4);
      assert.ok(uids.every((uid: string) => uid.startsWith("hidden6_")));
    });
  });

  await describe("events where 'ends-with' pattern", async () => {
    await test("by summary", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(data, "summary", "ends-with", "Summary");

      assert.equal(uids.length, 5);
      assert.ok(uids.every((uid: string) => uid.startsWith("hidden4_")));
    });

    await test("by description", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(
        data,
        "description",
        "ends-with",
        "ThisOne"
      );

      assert.equal(uids.length, 5);
      assert.ok(uids.every((uid: string) => uid.startsWith("hidden5_")));
    });

    await test("by location", async () => {
      const [_, uids]: IncludedEventsAndUids = await getIncludedEventsAndUids(data, "location", "ends-with", "ThisOne");

      assert.equal(uids.length, 4);
      assert.ok(uids.every((uid: string) => uid.startsWith("hidden6_")));
    });
  });
});
