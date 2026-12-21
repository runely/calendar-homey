import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { parseIncludeOnlyPattern } from "../lib/include-only-pattern.js";
import type { IncludeOnlyPatternParseResult } from "../types/IcalCalendar.type";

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
