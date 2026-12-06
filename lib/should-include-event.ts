import type { ParameterValue, VEvent } from "node-ical";
import type {
  IncludeOnlyPattern,
  IncludeOnlyPatternEventResult,
  IncludeOnlyPatternProperty,
  IncludeOnlyPatternType
} from "../types/IcalCalendar.type.js";

const getPatternPropertyValue = (value: VEvent, patternProperty: IncludeOnlyPatternProperty): ParameterValue =>
  value[patternProperty] as ParameterValue;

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

export const shouldIncludeEvent = (event: VEvent, pattern: IncludeOnlyPattern): IncludeOnlyPatternEventResult => {
  const valueField: ParameterValue = getPatternPropertyValue(event, pattern.property);
  if (valueField === undefined) {
    return {
      decision: isNegativeMatchType(pattern.type)
        ? "MissingPropertyWithNegativeMatchType"
        : "MissingPropertyWithPositiveMatchType"
    };
  }

  try {
    if (typeof valueField === "string") {
      return {
        decision: "PropertyExists",
        result: matchValueField(valueField, pattern)
      };
    }

    return {
      decision: "PropertyExists",
      result: matchValueField(valueField.val, pattern)
    };
  } catch (error) {
    return {
      decision: "PropertyError",
      error: (error as Error).message
    };
  }
};
