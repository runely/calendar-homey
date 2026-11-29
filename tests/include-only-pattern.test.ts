import assert from "node:assert/strict";
import { describe, test } from "node:test";

import type { CalendarComponent, VEvent } from "node-ical";

import { getAllValuesOrIncludedOnly } from "../lib/get-all-values-or-included-only.js";
import { parseIncludeOnlyPattern } from "../lib/include-only-pattern.js";
import type { IncludeOnlyPattern, IncludeOnlyPatternParseResult } from "../types/IcalCalendar.type";
import { constructedApp } from "./lib/construct-app";

const createEvent = (uid: string, description: string | undefined): CalendarComponent =>
  ({ type: "VEVENT", uid, description }) as unknown as VEvent;

const getUids = (values: (CalendarComponent | undefined)[]): string[] =>
  values.map((value: CalendarComponent | undefined) => (value as VEvent).uid);

describe("parseIncludeOnlyPattern", () => {
  test("returns no pattern when any of the values is empty", () => {
    const results: IncludeOnlyPatternParseResult[] = [
      parseIncludeOnlyPattern("", "description", "office"),
      parseIncludeOnlyPattern("includes", undefined, "office"),
      parseIncludeOnlyPattern("includes", "description", "")
    ];

    for (const result of results) {
      assert.deepEqual(result, { ok: true, value: null });
    }
  });

  test("returns the pattern when type and property are supported and text is set", () => {
    const result: IncludeOnlyPatternParseResult = parseIncludeOnlyPattern("starts-with", "summary", "Meeting");

    assert.deepEqual(result, { ok: true, value: { type: "starts-with", property: "summary", text: "Meeting" } });
  });

  test("returns an error naming the type when the type is not supported", () => {
    const result: IncludeOnlyPatternParseResult = parseIncludeOnlyPattern("contains", "summary", "Meeting");

    assert.equal(result.ok, false);
    assert.match(!result.ok ? result.error : "", /match type 'contains' is not supported/);
  });

  test("returns an error naming the property when the property is not supported", () => {
    const result: IncludeOnlyPatternParseResult = parseIncludeOnlyPattern("includes", "organizer", "Meeting");

    assert.equal(result.ok, false);
    assert.match(!result.ok ? result.error : "", /match property 'organizer' is not supported/);
  });
});

describe("getAllValuesOrIncludedOnly", () => {
  const values: CalendarComponent[] = [
    createEvent("in-office", "Meeting in office"),
    createEvent("remote", "Remote meeting"),
    createEvent("no-description", undefined)
  ];

  test("returns all values when no pattern is given", () => {
    const result = getAllValuesOrIncludedOnly(constructedApp, values, null);

    assert.deepEqual(getUids(result), ["in-office", "remote", "no-description"]);
  });

  test("excludes events missing the property for a positive match type", () => {
    const pattern: IncludeOnlyPattern = { type: "includes", property: "description", text: "office" };

    const result = getAllValuesOrIncludedOnly(constructedApp, values, pattern);

    assert.deepEqual(getUids(result), ["in-office"]);
  });

  test("keeps events missing the property for a negative match type", () => {
    const pattern: IncludeOnlyPattern = { type: "not-includes", property: "description", text: "office" };

    const result = getAllValuesOrIncludedOnly(constructedApp, values, pattern);

    assert.deepEqual(getUids(result), ["remote", "no-description"]);
  });
});
