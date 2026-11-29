import type { App } from "homey";
import type { CalendarComponent, ParameterValue, VEvent } from "node-ical";
import type { AppTests } from "../types/Homey.type.js";
import type { IncludeOnlyPattern, IncludeOnlyPatternType } from "../types/IcalCalendar.type.js";

const getPatternPropertyValue = (value: VEvent, pattern: IncludeOnlyPattern): ParameterValue =>
  value[pattern.property] as ParameterValue;

const isNegativeMatchType = (type: IncludeOnlyPatternType): boolean => type === "not-includes" || type === "not-equals";

const matchValueField = (value: string, pattern: IncludeOnlyPattern): boolean => {
  switch (pattern.type) {
    case "includes":
      return value.includes(pattern.text);
    case "not-includes":
      return !value.includes(pattern.text);
    case "starts-with":
      return value.startsWith(pattern.text);
    case "ends-with":
      return value.endsWith(pattern.text);
    case "equals":
      return value === pattern.text;
    case "not-equals":
      return value !== pattern.text;
  }
};

export const getAllValuesOrIncludedOnly = (
  app: App | AppTests,
  values: (CalendarComponent | undefined)[],
  pattern: IncludeOnlyPattern | null
): (CalendarComponent | undefined)[] => {
  if (pattern === null) {
    app.log("getAllValuesOrIncludedOnly: Include only pattern is not configured. Returning all events");
    return values;
  }

  app.log(
    `[WARN] getAllValuesOrIncludedOnly: Include only pattern is configured: Only events where '${pattern.property}' '${pattern.type}' '${pattern.text}' will be kept!`
  );

  return values.filter((value: CalendarComponent | undefined) => {
    if (value === undefined || value.type !== "VEVENT") {
      return true;
    }

    const valueField: ParameterValue = getPatternPropertyValue(value, pattern);
    if (valueField === undefined) {
      if (isNegativeMatchType(pattern.type)) {
        app.log(
          `[WARN] getAllValuesOrIncludedOnly: ${pattern.property} property field is not present on ${value.uid} but it still satisfies on '${pattern.type}' '${pattern.text}'`
        );
        return true;
      }

      app.log(
        `[WARN] getAllValuesOrIncludedOnly: ${pattern.property} property field is not present on ${value.uid} and will be skipped`
      );
      return false;
    }

    try {
      if (typeof valueField === "string") {
        return matchValueField(valueField, pattern);
      }

      return matchValueField(valueField.val, pattern);
    } catch (error) {
      app.error(`[ERROR] getAllValuesOrIncludedOnly: Failed to match value field: ${(error as Error).message}`);
      return false;
    }
  });
};
