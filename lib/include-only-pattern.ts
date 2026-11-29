import type {
  IncludeOnlyPatternParseResult,
  IncludeOnlyPatternProperty,
  IncludeOnlyPatternType
} from "../types/IcalCalendar.type.js";

// Records keyed by the unions make the compiler reject a missing or unknown member
const includeOnlyPatternTypeLookup: Record<IncludeOnlyPatternType, true> = {
  includes: true,
  "not-includes": true,
  "starts-with": true,
  "ends-with": true,
  equals: true,
  "not-equals": true
};

const includeOnlyPatternPropertyLookup: Record<IncludeOnlyPatternProperty, true> = {
  description: true,
  summary: true,
  location: true
};

export const includeOnlyPatternTypes: IncludeOnlyPatternType[] = Object.keys(
  includeOnlyPatternTypeLookup
) as IncludeOnlyPatternType[];

export const includeOnlyPatternProperties: IncludeOnlyPatternProperty[] = Object.keys(
  includeOnlyPatternPropertyLookup
) as IncludeOnlyPatternProperty[];

export const isIncludeOnlyPatternType = (value: unknown): value is IncludeOnlyPatternType =>
  typeof value === "string" && Object.hasOwn(includeOnlyPatternTypeLookup, value);

export const isIncludeOnlyPatternProperty = (value: unknown): value is IncludeOnlyPatternProperty =>
  typeof value === "string" && Object.hasOwn(includeOnlyPatternPropertyLookup, value);

/**
 * Validates raw include-only values (from the settings page or stored settings).
 * Any empty value means the filter is off (`value: null`). A non-empty but unknown type/property is an error.
 */
export const parseIncludeOnlyPattern = (
  type: string | undefined,
  property: string | undefined,
  text: string | undefined
): IncludeOnlyPatternParseResult => {
  if (!type || !property || !text) {
    return { ok: true, value: null };
  }

  if (!isIncludeOnlyPatternType(type)) {
    return {
      ok: false,
      error: `Include only match type '${type}' is not supported (expected one of: ${includeOnlyPatternTypes.join(", ")}). Select a match type again in app settings`
    };
  }

  if (!isIncludeOnlyPatternProperty(property)) {
    return {
      ok: false,
      error: `Include only match property '${property}' is not supported (expected one of: ${includeOnlyPatternProperties.join(", ")}). Select a match property again in app settings`
    };
  }

  return { ok: true, value: { type, property, text } };
};
