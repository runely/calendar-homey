import type { DateTime } from "luxon";
import type { DateType } from "node-ical";

export type BusyStatus = "FREE" | "TENTATIVE" | "BUSY" | "OOF" | "WORKINGELSEWHERE";

export type Calendar = {
  name: string;
  events: CalendarEvent[];
};

export type CalendarEvent = {
  start: DateTime<true>;
  dateType: DateType;
  end: DateTime<true>;
  uid: string;
  description: string | undefined;
  location: string;
  summary: string;
  created?: DateTime<true>;
  fullDayEvent: boolean;
  freeBusy?: BusyStatus;
  meetingUrl?: string;
  local: boolean;
  changed?: CalendarEventPropertyChanged[];
  oldEvent?: CalendarEvent;
};

export type CalendarEventExtended = CalendarEvent & {
  calendarName: string;
};

export type CalendarEventUid = {
  calendar: string;
  uid: string;
};

export type CalendarEventPropertyChanged = {
  type: string;
  previousValue: string;
  newValue: string;
};

export type CalendarMetaData = {
  name: string;
  eventCount: number;
  lastFailedSync?: string;
  lastSuccessfullSync?: string;
};

export type ConditionCaller = "condition" | "changedEvent" | "deletedEvent" | "event_added" | "event_added_calendar";

export type ConvertToMinutesType = undefined | "1" | "2" | "3" | "4";

export type EventDuration = {
  /** Humanized duration string */
  duration: string;
  /** Duration in minutes */
  durationMinutes: number;
};

export type FallbackUri = {
  fallbackProtocol: string;
  fallbackUri: string;
  protocol: string;
};

export type FilterMatcher = "contains" | "ends with" | "equal" | "starts with";

export type FilterProperty = "description" | "location" | "summary" | "uid";

export type HasDataFalsyType = undefined | null | string | [] | object;

export type HasDataTruthyType = boolean | number | [] | string | object;

export type HasDataType = HasDataFalsyType | HasDataTruthyType;

export type IncludeOnlyPatternType =
  "includes" | "not-includes" | "starts-with" | "ends-with" | "equals" | "not-equals";

export type IncludeOnlyPatternProperty = "description" | "summary" | "location";

export type IncludeOnlyPattern = {
  type: IncludeOnlyPatternType;
  property: IncludeOnlyPatternProperty;
  text: string;
};

export type IncludeOnlyPatternEventResult =
  | {
      decision: "MissingPropertyWithNegativeMatchType";
    }
  | {
      decision: "MissingPropertyWithPositiveMatchType";
    }
  | {
      decision: "PropertyExists";
      result: boolean;
    }
  | {
      decision: "PropertyError";
      error: string;
    };

export type IncludeOnlyPatternParseResult =
  { ok: true; value: IncludeOnlyPattern | null } | { ok: false; error: string };

export type IcalSettingEntry = {
  name: string;
  uri: string;
  includeOnlyPatternText?: string;
  includeOnlyPatternType?: IncludeOnlyPatternType;
  includeOnlyPatternProperty?: IncludeOnlyPatternProperty;
  failed?: string;
};

export type LocalEvent = CalendarEvent & {
  calendar: string;
};

export type LocalJsonEvent = {
  start: string;
  dateType: string;
  end: string;
  uid: string;
  description: string;
  location: string;
  summary: string;
  created?: string;
  fullDayEvent: boolean;
  freeBusy?: string;
  meetingUrl?: string;
  local: boolean;
  calendar: string;
};

export type NextEvent = {
  calendarName: string;
  event: CalendarEvent;
  startsIn: number;
  endsIn: number;
};

export type SyncInterval = {
  auto: boolean;
  cron: string;
  error?: string;
};

export type TriggerChangedCalendarTokens = {
  event_name: string;
  event_calendar_name: string;
  event_type: string;
  event_prev_value: string;
  event_new_value: string;
  event_was_ongoing: boolean;
  event_ongoing: boolean;
  event_start_date: string;
  event_start_time: string;
  event_end_date: string;
  event_end_time: string;
  event_duration_readable: string;
  event_duration: number;
  event_weekday_readable: string;
  event_month_readable: string;
  event_date_of_month: number;
};

export type TriggerEvent = {
  calendarName: string;
  event: CalendarEvent | LocalEvent;
  triggerId: string;
  state?: TriggerState;
};

export type TriggerFlowTokens = {
  event_name: string;
  event_description: string;
  event_location: string;
  event_duration_readable: string;
  event_duration: number;
  event_calendar_name: string;
  event_fullday_event: boolean;
  event_status: string;
  event_meeting_url: string;
  event_weekday_readable: string;
  event_month_readable: string;
  event_date_of_month: number;

  event_start_date?: string;
  event_start_time?: string;
  event_end_date?: string;
  event_end_time?: string;
  event_ongoing?: boolean;
};

export type TriggerState = {
  calendarName?: string;
  when?: number;
};

export type TriggerSynchronizationTokens = {
  calendar_name: string;
  calendar_error: string;
  on_calendar_load: boolean;
  on_event_load: boolean;
  event_name: string;
  event_uid: string;
};
