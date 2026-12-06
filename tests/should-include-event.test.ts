import assert from "node:assert/strict";
import { test } from "node:test";
import type { DateWithTimeZone, VEvent } from "node-ical";

import { createDateWithTimeZone } from "../lib/create-date-with-timezone.js";
import { shouldIncludeEvent } from "../lib/should-include-event.js";

import type { IncludeOnlyPattern, IncludeOnlyPatternEventResult } from "../types/IcalCalendar.type.js";

test("shouldIncludeEvent should return 'PropertyError' when matching failed", () => {
  const dateWithTimezone: DateWithTimeZone = createDateWithTimeZone(new Date(), "UTC");

  const event: VEvent = {
    type: "VEVENT",
    uid: "whatever",
    dtstamp: dateWithTimezone,
    start: dateWithTimezone,
    datetype: "date-time",
    summary: {
      // @ts-expect-error - Used a non-existing property to force it to throw internally
      nonExistingValProp: "Summary",
      params: {}
    }
  };

  const pattern: IncludeOnlyPattern = {
    property: "summary",
    type: "includes",
    text: "Summary"
  };

  const result: IncludeOnlyPatternEventResult = shouldIncludeEvent(event, pattern);

  assert.equal(result.decision, "PropertyError");
  assert.ok("error" in result);
});
