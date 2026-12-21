import type Homey from "homey";
import type { Calendar } from "../../types/IcalCalendar.type.js";

type App = {
  getCalendars(): Calendar[];
  getCalendarColors(): Record<string, string>;
  getLanguage(): string;
};

type Req = {
  homey: Homey.App["homey"];
  query: Record<string, string>;
  params: Record<string, string>;
  body: Record<string, unknown>;
};

type ReqNoBody = Omit<Req, "body"> & { body: Record<never, never> };

type CalendarWidgetEvent = {
  id: string;
  title: string;
  start: string;
  end: string | null;
  allDay: boolean;
  daySpan: number;
  calendar: string;
  location: string;
  color?: string;
};

const DEFAULT_DAYS_AHEAD: number = 3; // NOTE: Follows the 'value' setting on daysAhead in widget.compose.json
const MAX_DAYS_AHEAD: number = 60; // NOTE: Follows the 'max' setting on daysAhead in widget.compose.json
const MS_PER_DAY: number = 24 * 60 * 60 * 1000;

export default {
  async getEvents({ homey, query }: ReqNoBody): Promise<CalendarWidgetEvent[]> {
    const calendarToShow: string = query.calendarToShow;
    const app = homey.app as unknown as App;
    let calendars: Calendar[] = app.getCalendars();
    if (calendars.length === 0) {
      return [];
    }
    if (calendarToShow !== '') {
      calendars = calendars.filter((calendar: Calendar) => calendar.name === calendarToShow);
    }

    const colors: Record<string, string> = app.getCalendarColors();

    const daysAhead: number = Math.max(1, Math.min(MAX_DAYS_AHEAD, Number(query.daysAhead) || DEFAULT_DAYS_AHEAD));
    const showCalendarName: boolean = query.showCalendarName !== "false";
    const showLocation: boolean = query.showLocation === "true";

    const now: Date = new Date();
    const startOfToday: Date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const until: Date = new Date(startOfToday.getTime() + daysAhead * MS_PER_DAY);

    const upcoming: CalendarWidgetEvent[] = [];

    for (const calendar of calendars) {
      const color: string | undefined = colors[calendar.name];
      for (const event of calendar.events) {
        const start: Date = event.start.toJSDate();
        const end: Date = event.end.toJSDate();

        if (end < now) {
          continue;
        }

        if (start > until) {
          continue;
        }

        const startDay: number = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
        const lastMoment: Date = event.fullDayEvent ? new Date(end.getTime() - MS_PER_DAY) : end;
        const lastDay: number = new Date(lastMoment.getFullYear(), lastMoment.getMonth(), lastMoment.getDate()).getTime();
        const daySpan: number = Math.max(1, Math.round((lastDay - startDay) / MS_PER_DAY) + 1);

        upcoming.push({
          id: event.uid,
          title: event.summary,
          start: event.start.toISO() ?? "",
          end: event.fullDayEvent ? null : (event.end.toISO() ?? null),
          allDay: event.fullDayEvent,
          daySpan,
          calendar: showCalendarName ? calendar.name : "",
          location: showLocation ? event.location : "",
          color
        });
      }
    }

    upcoming.sort((a: CalendarWidgetEvent, b: CalendarWidgetEvent) => a.start.localeCompare(b.start));

    return upcoming;
  },

  async getLanguage({ homey }: ReqNoBody): Promise<string> {
    const app = homey.app as unknown as App;
    return app.getLanguage();
  }
};
