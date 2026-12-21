import assert from "node:assert/strict";
import { test } from "node:test";
import type { DateWithTimeZone, VEvent } from "node-ical";

import { createDateWithTimeZone } from "../lib/create-date-with-timezone.js";
import { shouldIncludeEvent } from "../lib/should-include-event.js";

import type {
  IncludeOnlyPattern,
  IncludeOnlyPatternEventResult,
  IncludeOnlyPatternType
} from "../types/IcalCalendar.type.js";

const dateWithTimezone: DateWithTimeZone = createDateWithTimeZone(new Date(), "UTC");

test("shouldIncludeEvent should return 'PropertyError' when summary is an object with a non-existing property", () => {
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

(["not-includes", "not-equals"] as IncludeOnlyPatternType[]).forEach((type: IncludeOnlyPatternType) => {
  test(`shouldIncludeEvent should return 'MissingPropertyWithNegativeMatchType' when summary isn't present and include only pattern type === '${type}'`, () => {
    // @ts-expect-error - Left out non-optional property summary to force it to return 'MissingPropertyWithNegativeMatchType'
    const event: VEvent = {
      type: "VEVENT",
      uid: "whatever",
      dtstamp: dateWithTimezone,
      start: dateWithTimezone,
      datetype: "date-time"
    };

    const pattern: IncludeOnlyPattern = {
      property: "summary",
      type,
      text: "Summary"
    };

    const result: IncludeOnlyPatternEventResult = shouldIncludeEvent(event, pattern);

    assert.equal(result.decision, "MissingPropertyWithNegativeMatchType");
  });

  test(`shouldIncludeEvent should return 'MissingPropertyWithNegativeMatchType' when location isn't present and include only pattern type === '${type}'`, () => {
    const event: VEvent = {
      type: "VEVENT",
      uid: "whatever",
      dtstamp: dateWithTimezone,
      start: dateWithTimezone,
      datetype: "date-time",
      summary: ""
    };

    const pattern: IncludeOnlyPattern = {
      property: "location",
      type,
      text: "Summary"
    };

    const result: IncludeOnlyPatternEventResult = shouldIncludeEvent(event, pattern);

    assert.equal(result.decision, "MissingPropertyWithNegativeMatchType");
  });

  test(`shouldIncludeEvent should return 'MissingPropertyWithNegativeMatchType' when description isn't present and include only pattern type === '${type}'`, () => {
    const event: VEvent = {
      type: "VEVENT",
      uid: "whatever",
      dtstamp: dateWithTimezone,
      start: dateWithTimezone,
      datetype: "date-time",
      summary: ""
    };

    const pattern: IncludeOnlyPattern = {
      property: "description",
      type,
      text: "Summary"
    };

    const result: IncludeOnlyPatternEventResult = shouldIncludeEvent(event, pattern);

    assert.equal(result.decision, "MissingPropertyWithNegativeMatchType");
  });
});

(["includes", "equals", "starts-with", "ends-with"] as IncludeOnlyPatternType[]).forEach(
  (type: IncludeOnlyPatternType) => {
    test(`shouldIncludeEvent should return 'MissingPropertyWithPositiveMatchType' when summary isn't present and include only pattern type === '${type}'`, () => {
      // @ts-expect-error - Left out non-optional property summary to force it to return 'MissingPropertyWithPositiveMatchType'
      const event: VEvent = {
        type: "VEVENT",
        uid: "whatever",
        dtstamp: dateWithTimezone,
        start: dateWithTimezone,
        datetype: "date-time"
      };

      const pattern: IncludeOnlyPattern = {
        property: "summary",
        type,
        text: "Summary"
      };

      const result: IncludeOnlyPatternEventResult = shouldIncludeEvent(event, pattern);

      assert.equal(result.decision, "MissingPropertyWithPositiveMatchType");
    });

    test(`shouldIncludeEvent should return 'MissingPropertyWithPositiveMatchType' when location isn't present and include only pattern type === '${type}'`, () => {
      const event: VEvent = {
        type: "VEVENT",
        uid: "whatever",
        dtstamp: dateWithTimezone,
        start: dateWithTimezone,
        datetype: "date-time",
        summary: ""
      };

      const pattern: IncludeOnlyPattern = {
        property: "location",
        type,
        text: "Summary"
      };

      const result: IncludeOnlyPatternEventResult = shouldIncludeEvent(event, pattern);

      assert.equal(result.decision, "MissingPropertyWithPositiveMatchType");
    });

    test(`shouldIncludeEvent should return 'MissingPropertyWithPositiveMatchType' when description isn't present and include only pattern type === '${type}'`, () => {
      const event: VEvent = {
        type: "VEVENT",
        uid: "whatever",
        dtstamp: dateWithTimezone,
        start: dateWithTimezone,
        datetype: "date-time",
        summary: ""
      };

      const pattern: IncludeOnlyPattern = {
        property: "description",
        type,
        text: "Summary"
      };

      const result: IncludeOnlyPatternEventResult = shouldIncludeEvent(event, pattern);

      assert.equal(result.decision, "MissingPropertyWithPositiveMatchType");
    });
  }
);
