import {
  includeOnlyPatternProperties,
  includeOnlyPatternTypes,
  parseIncludeOnlyPattern
} from "../lib/include-only-pattern.js";
import { varMgmt } from "../lib/variable-management.js";
import type { HitCount, HitCountVariant } from "../types/HitCount.type.js";
import type { HomeySettings, SelectOption } from "../types/HomeySettings.type.js";
import type {
  IcalSettingEntry,
  IncludeOnlyPatternParseResult,
  IncludeOnlyPatternProperty,
  IncludeOnlyPatternType,
  SyncInterval
} from "../types/IcalCalendar.type.js";
import type { SettingEventLimit, SettingEventLimitType } from "../types/VariableMgmt.type.js";

declare global {
  // noinspection JSUnusedGlobalSymbols
  interface Window {
    onHomeyReady: (homey: HomeySettings) => void;
  }
}

let homey: HomeySettings;

const isHitCountVariantKey = (key: string, variant: HitCountVariant): key is keyof HitCountVariant =>
  Object.hasOwn(variant, key);

const onHomeyReady = (Homey: HomeySettings): void => {
  homey = Homey;

  // Tell Homey we're ready to be displayed
  Homey.ready();

  // setting ids
  const settingsUris: string = varMgmt.setting.icalUris;
  const settingsSyncInterval: string = varMgmt.setting.syncInterval;
  const settingsDateFormatLong: string = varMgmt.setting.dateFormatLong;
  const settingsDateFormatShort: string = varMgmt.setting.dateFormatShort;
  const settingsTimeFormat: string = varMgmt.setting.timeFormat;
  const settingsEventLimit: string = varMgmt.setting.eventLimit;
  const settingsMiscNextEventTokensPerCalendar: string = varMgmt.setting.nextEventTokensPerCalendar;
  const settingsDebugLogAllEvents: string = varMgmt.setting.logAllEvents;
  const hitCountDataPath: string = varMgmt.hitCount.data;
  const triggerAllChangedEventTypes: string = varMgmt.setting.triggerAllChangedEventTypes;
  const settingsCalendarColors: string = varMgmt.setting.calendarColors;
  const defaultCalendarColor: string = "#05A22C";

  // buttons
  const newItemBtnElement = document.getElementById("newItem") as HTMLButtonElement | null;
  const saveBtnElement = document.getElementById("save") as HTMLButtonElement | null;
  const resetBtnElement = document.getElementById("reset") as HTMLButtonElement | null;
  if (!newItemBtnElement || !saveBtnElement || !resetBtnElement) {
    Homey.alert("Settings page not working as expected :(");
    throw new Error("newItemBtnElement, saveBtnElement and/or resetBtnElement was not found");
  }

  // tabs and panels
  const settingsTab = document.getElementById("settings-tab") as HTMLDivElement | null;
  const hitCountTab = document.getElementById("hitcount-tab") as HTMLDivElement | null;
  const panelSettings = document.getElementById("settings-panel") as HTMLDivElement | null;
  const panelHitCount = document.getElementById("hitcount-panel") as HTMLDivElement | null;
  const hitCountTable = document.getElementById("hitcount-table") as HTMLTableSectionElement | null;
  if (!settingsTab || !hitCountTab || !panelSettings || !panelHitCount || !hitCountTable) {
    Homey.alert("Settings page not working as expected :(");
    throw new Error("settingsTab, hitCountTab, panelSettings, panelHitCount and/or hitCountTable was not found");
  }

  const emptySelect: SelectOption<""> = {
    value: "",
    text: Homey.__("settings.select_empty")
  };

  const includeOnlyMatchPropertyTypes: SelectOption<IncludeOnlyPatternProperty>[] = includeOnlyPatternProperties.map(
    (property: IncludeOnlyPatternProperty) => ({
      value: property,
      text: Homey.__(`settings.calendars.include_only.match_properties.${property}`)
    })
  );

  const includeOnlyMatchTypeTypes: SelectOption<IncludeOnlyPatternType>[] = includeOnlyPatternTypes.map(
    (type: IncludeOnlyPatternType) => ({
      value: type,
      text: Homey.__(`settings.calendars.include_only.match_types.${type}`)
    })
  );

  // default settings
  const eventLimitTypes: SelectOption[] = [
    {
      value: "days",
      text: Homey.__("settings.syncsettings.eventlimit.types.days")
    },
    {
      value: "weeks",
      text: Homey.__("settings.syncsettings.eventlimit.types.weeks")
    },
    {
      value: "months",
      text: Homey.__("settings.syncsettings.eventlimit.types.months")
    },
    {
      value: "years",
      text: Homey.__("settings.syncsettings.eventlimit.types.years")
    }
  ];
  const eventLimitDefault: SettingEventLimit = varMgmt.setting.eventLimitDefault;

  const addHitCountRow = (
    name: string,
    todayCount: number = 0,
    totalCount: number = 0,
    lastTriggered: string = ""
  ): void => {
    const rowElement: HTMLTableRowElement = document.createElement("tr");
    const columnNameElem: HTMLTableCellElement = document.createElement("td");
    const columnTotalElem: HTMLTableCellElement = document.createElement("td");
    const columnTodayElem: HTMLTableCellElement = document.createElement("td");
    const columnLastTriggeredElem: HTMLTableCellElement = document.createElement("td");

    columnNameElem.textContent = name;
    columnTodayElem.textContent = todayCount.toString();
    columnTotalElem.textContent = totalCount.toString();
    columnLastTriggeredElem.textContent = lastTriggered;
    rowElement.appendChild(columnNameElem);
    rowElement.appendChild(columnTodayElem);
    rowElement.appendChild(columnTotalElem);
    rowElement.appendChild(columnLastTriggeredElem);
    hitCountTable.appendChild(rowElement);
  };

  // get uris from settings
  Homey.get(settingsUris, (err: Error | null, uris: IcalSettingEntry[] | null) => {
    if (err) {
      return Homey.alert(err.message);
    }

    renderCalendarItems(uris, includeOnlyMatchTypeTypes, includeOnlyMatchPropertyTypes, emptySelect);

    Homey.get(settingsCalendarColors, (colorErr: Error | null, colors: Record<string, string> | null) => {
      if (colorErr) {
        return Homey.alert(colorErr.message);
      }

      renderCalendarColorRows(
        (uris || []).map((u: IcalSettingEntry) => u.name),
        colors || {},
        defaultCalendarColor
      );
    });
  });

  const calendarColorsRefreshBtn = document.getElementById("calendarcolors-refresh") as HTMLButtonElement | null;
  if (!calendarColorsRefreshBtn) {
    throw new Error("calendarcolors-refresh button not found");
  }

  calendarColorsRefreshBtn.addEventListener("click", () => {
    const names: string[] = readCurrentCalendarNames();
    const existing: Record<string, string> = readCurrentColors();

    renderCalendarColorRows(names, existing, defaultCalendarColor);
  });

  Homey.get(settingsSyncInterval, (err: Error | null, interval: SyncInterval | null) => {
    if (err) {
      return Homey.alert(err.message);
    }

    if (!interval) {
      return Homey.alert("Sync interval has not been set yet. Please restart the app and try again.");
    }

    renderSyncInterval(interval);
  });

  // get event limit from settings
  Homey.get(settingsEventLimit, (err: Error | null, limit: SettingEventLimit | null) => {
    if (err) {
      return Homey.alert(err.message);
    }

    if (!limit) {
      Homey.set(settingsEventLimit, eventLimitDefault, (err: Error | null) => {
        if (err) {
          return Homey.alert(err.message);
        }
      });

      limit = eventLimitDefault;
    }

    renderEventLimit(limit, eventLimitTypes);
  });

  // get date long from settings
  Homey.get(settingsDateFormatLong, (err: Error | null, date: string | null) => {
    if (err) {
      return Homey.alert(err.message);
    }

    if (!date) {
      return Homey.alert("date-long format has not been set yet. Please restart the app and try again.");
    }

    renderDateTimeFormat("date-long", date);
  });

  // get date short from settings
  Homey.get(settingsDateFormatShort, (err: Error | null, date: string | null) => {
    if (err) {
      return Homey.alert(err.message);
    }

    if (!date) {
      return Homey.alert("date-short format has not been set yet. Please restart the app and try again.");
    }

    renderDateTimeFormat("date-short", date);
  });

  // get time from settings
  Homey.get(settingsTimeFormat, (err: Error | null, time: string | null) => {
    if (err) {
      return Homey.alert(err.message);
    }

    if (!time) {
      return Homey.alert("time format has not been set yet. Please restart the app and try again.");
    }

    renderDateTimeFormat("time", time);
  });

  // get nextEventTokensPerCalendar from settings
  Homey.get(settingsMiscNextEventTokensPerCalendar, (err: Error | null, state: boolean | string | null) => {
    if (err) {
      return Homey.alert(err.message);
    }

    renderSharedInputSetting(`misc-${settingsMiscNextEventTokensPerCalendar}`, state);
  });

  // get triggerAllChangedEventTypes
  Homey.get(triggerAllChangedEventTypes, (err: Error | null, state: boolean | string | null) => {
    if (err) {
      return Homey.alert(err.message);
    }

    renderSharedInputSetting(`misc-${triggerAllChangedEventTypes}`, state);
  });

  // get logAllEvents from settings
  Homey.get(settingsDebugLogAllEvents, (err: Error | null, state: boolean | string | null) => {
    if (err) {
      return Homey.alert(err.message);
    }

    renderSharedInputSetting(`debug-${settingsDebugLogAllEvents}`, state);
  });

  // get hitCountData
  Homey.get(hitCountDataPath, (err: Error | null, hitCountData: string | null) => {
    if (err) {
      return Homey.alert(err.message);
    }

    const data: HitCount[] = hitCountData ? JSON.parse(hitCountData) : [];

    data.forEach((hitCount: HitCount) => {
      if (hitCount.variants.length === 0) {
        addHitCountRow(hitCount.name);
        return;
      }

      hitCount.variants.forEach((variant: HitCountVariant) => {
        let name: string = hitCount.name;
        for (const match of name.matchAll(/(\[\[.\w+]])/g)) {
          if (!match || match.length === 0 || typeof match[0] !== "string") {
            continue;
          }

          const m: string = match[0];
          const a: string = m.replace("[[", "").replace("]]", "");
          if (!isHitCountVariantKey(a, variant)) {
            continue;
          }

          const av: number | string | undefined = variant[a];
          if (av === undefined) {
            continue;
          }

          const replacement: string = a === "type" ? Homey.__(`hitcount.typeLabels.${av}`) : av.toString();
          name = name.replace(m, replacement);
        }

        addHitCountRow(name, variant.today, variant.total, variant.lastTriggered);
      });
    });
  });

  // save settings
  saveBtnElement.addEventListener("click", () => {
    // save date-long to settings
    const savedDateFormatLong: string = saveDateTimeFormat("date-long");
    if (!savedDateFormatLong) {
      return;
    }

    Homey.set(settingsDateFormatLong, savedDateFormatLong, (err: Error | null) => {
      if (err) {
        return Homey.alert(err.message);
      }
    });

    // save date-short to settings
    const savedDateFormatShort: string = saveDateTimeFormat("date-short");
    if (!savedDateFormatShort) {
      return;
    }

    Homey.set(settingsDateFormatShort, savedDateFormatShort, (err: Error | null) => {
      if (err) {
        return Homey.alert(err.message);
      }
    });

    // save time to settings
    const savedTimeFormat: string = saveDateTimeFormat("time");
    if (!savedTimeFormat) {
      return;
    }

    Homey.set(settingsTimeFormat, savedTimeFormat, (err: Error | null) => {
      if (err) {
        return Homey.alert(err.message);
      }
    });

    // save limit to settings
    Homey.set(settingsEventLimit, saveEventLimit(), (err: Error | null) => {
      if (err) {
        return Homey.alert(err.message);
      }
    });

    // save tokensPerCalendar to settings
    Homey.set(
      settingsMiscNextEventTokensPerCalendar,
      saveSharedInputSetting(`misc-${settingsMiscNextEventTokensPerCalendar}`),
      (err: Error | null) => {
        if (err) {
          return Homey.alert(err.message);
        }
      }
    );

    // save triggerAllChangedEventTypes to settings
    Homey.set(
      triggerAllChangedEventTypes,
      saveSharedInputSetting(`misc-${triggerAllChangedEventTypes}`),
      (err: Error | null) => {
        if (err) {
          return Homey.alert(err.message);
        }
      }
    );

    // save logAllEvents to settings
    Homey.set(
      settingsDebugLogAllEvents,
      saveSharedInputSetting(`debug-${settingsDebugLogAllEvents}`),
      (err: Error | null) => {
        if (err) {
          return Homey.alert(err.message);
        }
      }
    );

    Homey.set(settingsSyncInterval, saveSyncInterval(), (err: Error | null) => {
      if (err) {
        return Homey.alert(err.message);
      }
    });

    // save calendar colors to settings
    Homey.set(settingsCalendarColors, readCurrentColors(), (err: Error | null) => {
      if (err) {
        return Homey.alert(err.message);
      }
    });

    // save uri to settings (THIS SHOULD BE THE LAST THING BEING SAVED to prevent fetching calendars if there's other settings to be saved first)
    Homey.set(settingsUris, saveCalendarItems(), (err: Error | null) => {
      if (err) {
        return Homey.alert(err.message);
      }
    });

    hideError();
    Homey.alert(Homey.__("settings.saved_alert"), "info");
  });

  // add new calendar item
  newItemBtnElement.addEventListener("click", () => {
    newCalendarItem();
  });

  // reset hitCountData
  resetBtnElement.addEventListener("click", () => {
    Homey.get(hitCountDataPath, (err: Error | null, hitCountData: string | null) => {
      if (err) {
        return Homey.alert(err.message);
      }

      const data: HitCount[] = hitCountData ? JSON.parse(hitCountData) : [];

      if (data.length === 0) {
        return Homey.alert("Hit count data not set yet", "info");
      }

      Homey.confirm(
        Homey.__("hitcount.panel.resetConfirm"),
        "warning",
        (confirmErr: Error | null, shouldReset: boolean) => {
          if (confirmErr) {
            return Homey.alert(confirmErr.message);
          }

          if (!shouldReset) {
            return;
          }

          data.forEach((hitCount: HitCount) => {
            hitCount.variants = [];
          });

          Homey.set(hitCountDataPath, JSON.stringify(data), (err: Error | null) => {
            if (err) {
              return Homey.alert(err.message);
            }

            for (let i: number = 0; i < 10; i++) {
              for (const child of hitCountTable.children) {
                hitCountTable.removeChild(child);
              }
            }
          });
        }
      );
    });
  });

  // if uri_failed exists as a setting, show error div
  renderUriFailedSetting(settingsUris, settingsSyncInterval);

  setInterval(() => renderUriFailedSetting(settingsUris, settingsSyncInterval), 3000);

  // tab activation
  const activateTab = (e: PointerEvent): void => {
    const element = e.target as HTMLDivElement | null;
    if (!element) {
      throw new Error("activateTab div target is not present...");
    }

    if (element.classList.contains("active-tab")) {
      return;
    }

    settingsTab.classList.toggle("active-tab");
    hitCountTab.classList.toggle("active-tab");
    panelSettings.classList.toggle("panel-hidden");
    panelHitCount.classList.toggle("panel-hidden");
  };

  settingsTab.addEventListener("click", activateTab);
  hitCountTab.addEventListener("click", activateTab);
};

const newCalendarItem = (
  name: string | null = null,
  uri: string | null = null,
  includeOnlyPatternText: string | null = null,
  includeOnlyPatternType: IncludeOnlyPatternType | null = null,
  includeOnlyPatternProperty: IncludeOnlyPatternProperty | null = null
): void => {
  const calendars = document.getElementById("calendars") as HTMLDivElement | null;
  if (!calendars) {
    throw new Error("div element with id 'calendars' not found");
  }

  const clonableElement = document.getElementsByClassName("clonable")[0] as HTMLFieldSetElement | null;
  if (!clonableElement) {
    throw new Error("fieldset element with class 'clonable' not found");
  }

  const newElementIndex: number = calendars.children.length + 1;
  const newElement = clonableElement.cloneNode(true) as HTMLFieldSetElement;

  const newUriNameElement = newElement.children[3] as HTMLInputElement | null;
  if (!newUriNameElement) {
    throw new Error("uri-name input element not found in cloned node");
  }

  const newUriUriElement = newElement.children[8] as HTMLInputElement | null;
  if (!newUriUriElement) {
    throw new Error("uri-uri input element not found in cloned node");
  }

  const newIncludeOnlyByPropertyElement = newElement.children[13]?.children[0]?.children[1] as HTMLSelectElement | null;
  if (!newIncludeOnlyByPropertyElement) {
    throw new Error("include-only-pattern-by-property input element not found in cloned node");
  }

  const newIncludeOnlyByTypeElement = newElement.children[13]?.children[1]?.children[1] as HTMLSelectElement | null;
  if (!newIncludeOnlyByTypeElement) {
    throw new Error("include-only-pattern-by-type input element not found in cloned node");
  }

  const newIncludeOnlyTextElement = newElement.children[13]?.children[2]?.children[1] as HTMLInputElement | null;
  if (!newIncludeOnlyTextElement) {
    throw new Error("include-only-pattern-text input element not found in cloned node");
  }

  // reset element
  newElement.classList = "";
  newUriNameElement.id = `uri-name${newElementIndex}`;
  newUriUriElement.id = `uri-uri${newElementIndex}`;
  newIncludeOnlyByPropertyElement.id = `include-only-pattern-by-property${newElementIndex}`;
  newIncludeOnlyByTypeElement.id = `include-only-pattern-by-type${newElementIndex}`;
  newIncludeOnlyTextElement.id = `include-only-pattern-text${newElementIndex}`;

  // create remove button
  const removeButton: HTMLButtonElement = document.createElement("button");
  removeButton.textContent = homey.__("settings.buttons.remove");
  removeButton.onclick = (): void => {
    if (!removeButton.parentNode) {
      console.error(`removeButton (${removeButton.id}) has no parent 🤔`);
      return;
    }

    calendars.removeChild(removeButton.parentNode);
  };

  newElement.appendChild(document.createElement("br"));
  newElement.appendChild(document.createElement("br"));
  newElement.appendChild(removeButton);

  // set values
  setTextInputValueByElement(newUriNameElement, newUriNameElement.id, name || "");
  setTextInputValueByElement(newUriUriElement, newUriUriElement.id, uri || "");
  newIncludeOnlyByPropertyElement.value = includeOnlyPatternProperty || "";
  newIncludeOnlyByTypeElement.value = includeOnlyPatternType || "";
  setTextInputPlaceholderByElement(
    newIncludeOnlyTextElement,
    newIncludeOnlyTextElement.id,
    homey.__("settings.calendars.include_only.match_text_description")
  );
  setTextInputValueByElement(newIncludeOnlyTextElement, newIncludeOnlyTextElement.id, includeOnlyPatternText || "");

  // append new calendar
  calendars.appendChild(newElement);
};

const renderCalendarItems = (
  calendars: IcalSettingEntry[] | null,
  includeOnlyMatchTypeTypes: SelectOption<IncludeOnlyPatternType>[],
  includeOnlyMatchPropertyTypes: SelectOption<IncludeOnlyPatternProperty>[],
  emptySelect: SelectOption<"">
): void => {
  setTextInputValueById("uri-name", calendars?.[0]?.name || "");
  setTextInputValueById("uri-uri", calendars?.[0]?.uri || "");
  setTextInputPlaceholderById(
    "include-only-pattern-text",
    homey.__("settings.calendars.include_only.match_text_description")
  );
  setTextInputValueById("include-only-pattern-text", calendars?.[0]?.includeOnlyPatternText || "");

  setupSelect(
    "include-only-pattern-by-property",
    includeOnlyMatchPropertyTypes,
    calendars?.[0]?.includeOnlyPatternProperty || "",
    emptySelect
  );

  setupSelect(
    "include-only-pattern-by-type",
    includeOnlyMatchTypeTypes,
    calendars?.[0]?.includeOnlyPatternType || "",
    emptySelect
  );

  if (!calendars || calendars.length === 0) {
    return;
  }

  for (let i: number = 1; i < calendars.length; i++) {
    const entry: IcalSettingEntry | undefined = calendars[i];
    if (entry === undefined) {
      continue;
    }

    const { name, uri, includeOnlyPatternText, includeOnlyPatternType, includeOnlyPatternProperty } = entry;
    if (!name) {
      console.error(`Name property for calendar index ${i} is not defined on calendar. This will not be savable...`);
    }

    if (!uri) {
      console.error(`Uri property for calendar index ${i} is not defined on calendar. This will not be savable...`);
    }

    newCalendarItem(
      name,
      uri,
      includeOnlyPatternText ?? null,
      includeOnlyPatternType ?? null,
      includeOnlyPatternProperty ?? null
    );
  }
};

const setTextInputPlaceholderByElement = (element: HTMLInputElement | null, inputId: string, value: string): void => {
  if (!element) {
    throw new Error(`${inputId} not found`);
  }

  element.placeholder = value;
};

const setTextInputPlaceholderById = (inputId: string, value: string): void =>
  setTextInputPlaceholderByElement(document.getElementById(inputId) as HTMLInputElement | null, inputId, value);

const setTextInputValueByElement = (element: HTMLInputElement | null, inputId: string, value: string): void => {
  if (!element) {
    throw new Error(`${inputId} not found`);
  }

  element.value = value;
};

const setTextInputValueById = (inputId: string, value: string): void =>
  setTextInputValueByElement(document.getElementById(inputId) as HTMLInputElement | null, inputId, value);

const getTextInputValueById = (inputId: string): string => {
  const element = document.getElementById(inputId) as HTMLInputElement | null;
  if (!element) {
    throw new Error(`${inputId} not found`);
  }

  return element.value;
};

const getSharedInputSettingValueById = (inputId: string): boolean | string => {
  const element = document.getElementById(inputId) as HTMLInputElement | null;
  if (!element) {
    throw new Error(`${inputId} not found`);
  }

  if (element.type === "checkbox") {
    return element.checked;
  }

  if (element.type === "text") {
    return element.value;
  }

  throw new Error(`input type of ${inputId} is of type ${element.type} which is not handled`);
};

const setupSelect = (
  elementId: string,
  valueTextList: SelectOption[],
  selectedValue: string,
  emptySelect: SelectOption | null = null
): void => {
  const element = document.getElementById(elementId) as HTMLSelectElement | null;
  if (!element) {
    throw new Error(`${elementId} not found`);
  }

  for (let i: number = 0; i < valueTextList.length; i++) {
    const selectOption: SelectOption | undefined = valueTextList[i];
    if (!selectOption) {
      continue;
    }

    const { value, text } = selectOption;

    if (i === 0 && emptySelect !== null) {
      const emptyOption: HTMLOptionElement = document.createElement("option");
      emptyOption.setAttribute("value", emptySelect.value);

      if (selectedValue === "") {
        emptyOption.setAttribute("selected", "true");
      }

      emptyOption.appendChild(document.createTextNode(emptySelect.text));
      element.appendChild(emptyOption);
    }

    const option = document.createElement("option");
    option.setAttribute("value", value);

    if (selectedValue === value) {
      option.setAttribute("selected", "true");
    }

    option.appendChild(document.createTextNode(text));
    element.appendChild(option);
  }
};

const renderSyncInterval = (interval: SyncInterval): void => {
  const syncSettingsIntervalAutoElement = document.getElementById(
    "syncsettings-interval-auto"
  ) as HTMLInputElement | null;
  if (!syncSettingsIntervalAutoElement) {
    throw new Error("syncsettings-interval-auto not found");
  }

  const syncSettingsIntervalCronElement = document.getElementById(
    "syncsettings-interval-cron"
  ) as HTMLInputElement | null;
  if (!syncSettingsIntervalCronElement) {
    throw new Error("syncsettings-interval-cron not found");
  }

  syncSettingsIntervalAutoElement.checked = interval.auto;
  syncSettingsIntervalCronElement.value = interval.cron;
};

const renderEventLimit = (limit: SettingEventLimit, limitTypes: SelectOption[]): void => {
  // add event limit value
  setTextInputValueById("eventlimit-value", limit.value);

  // add event limit types
  setupSelect("eventlimit-type", limitTypes, limit.type);
};

const renderDateTimeFormat = (type: string, format: string): void => {
  setTextInputValueById(`datetime-${type}`, format);
};

const renderSharedInputSetting = (setting: string, state: boolean | string | null): void => {
  if (!state) {
    return;
  }

  const element = document.getElementById(setting) as HTMLInputElement | null;
  if (!element) {
    throw new Error(`${setting} not found`);
  }

  if (typeof state === "boolean") {
    element.checked = state;
    return;
  }

  if (typeof state === "string") {
    element.value = state;
  }
};

const saveCalendarItems = (): IcalSettingEntry[] => {
  const calendarsDivElement = document.getElementById("calendars") as HTMLDivElement | null;
  if (!calendarsDivElement) {
    throw new Error("calendars div not found");
  }

  const calendars: Element[] = unfuckHtmlFuck(calendarsDivElement.children);
  const calendarNames: string[] = [];

  const calendarEntries: IcalSettingEntry[] = [];

  for (let i: number = 0; i < calendars.length; i++) {
    const calendar: Element | undefined = calendars[i];
    if (calendar?.localName !== "fieldset") {
      continue;
    }

    const calendarEntryIndex: number = i + 1;
    const name: string = (calendar.children[3] as HTMLInputElement).value;
    if (name.trim() === "") {
      homey.alert(`Name on calendar entry '${calendarEntryIndex}' is invalid`);
      throw `Name on calendar entry '${calendarEntryIndex}' is invalid`;
    }

    // calendar name must be unique to not mess up flow tokens
    if (calendarNames.includes(name)) {
      homey.alert(`Calendar entry ${calendarEntryIndex} (${name}) is invalid. Unique names are required!`);
      throw `Calendar entry ${calendarEntryIndex} (${name}) is invalid. Unique names are required!`;
    }

    let uri: string = (calendar.children[8] as HTMLInputElement).value;
    if (uri.trim() === "") {
      homey.alert(`Uri for calendar entry '${name}' at index '${calendarEntryIndex}' is invalid`);
      throw `Uri for calendar entry '${name}' at index '${calendarEntryIndex}' is invalid`;
    }

    // Replace webcal:// urls (from iCloud) with https://
    // WARNING: Apple iCal URLs are case-sensitive!!!!!!!!! DO NOT LOWER CASE!!!!!!!!
    uri = uri.replace("webcal://", "https://");

    // control that uri starts with 'http://' || 'https://'
    if (uri.indexOf("http://") === -1 && uri.indexOf("https://") === -1) {
      homey.alert(`Uri for calendar entry '${name}' at index '${calendarEntryIndex}' is invalid`);
      throw `Uri for calendar entry '${name}' at index '${calendarEntryIndex}' is invalid`;
    }

    const includeOnlyPatternProperty: string =
      (calendar.children[13]?.children[0]?.children[1] as HTMLSelectElement | undefined)?.value || "";
    const includeOnlyPatternType: string =
      (calendar.children[13]?.children[1]?.children[1] as HTMLSelectElement | undefined)?.value || "";
    const includeOnlyPatternText: string =
      (calendar.children[13]?.children[2]?.children[1] as HTMLInputElement | undefined)?.value || "";

    const includeOnlyPatternResult: IncludeOnlyPatternParseResult = parseIncludeOnlyPattern(
      includeOnlyPatternType,
      includeOnlyPatternProperty,
      includeOnlyPatternText
    );
    if (!includeOnlyPatternResult.ok) {
      homey.alert(
        `Calendar entry at index ${calendarEntryIndex} (${name}) is invalid. ${includeOnlyPatternResult.error}`
      );
      throw `Calendar entry at index ${calendarEntryIndex} (${name}) is invalid. ${includeOnlyPatternResult.error}`;
    }

    if (
      includeOnlyPatternResult.ok &&
      includeOnlyPatternResult.value === null &&
      (includeOnlyPatternProperty.trim() !== "" ||
        includeOnlyPatternType.trim() !== "" ||
        includeOnlyPatternText !== "")
    ) {
      homey.alert(
        `Filter on calendar entry '${name}' at index '${calendarEntryIndex}' is invalid. Please fix it before a new save!`
      );
      throw `Filter on calendar entry '${name}' at index '${calendarEntryIndex}' is invalid. Please fix it before a new save!`;
    }

    calendarNames.push(name);

    if (includeOnlyPatternResult.value !== null) {
      calendarEntries.push({
        name,
        uri,
        includeOnlyPatternType: includeOnlyPatternResult.value.type,
        includeOnlyPatternProperty: includeOnlyPatternResult.value.property,
        includeOnlyPatternText: includeOnlyPatternResult.value.text
      });

      continue;
    }

    calendarEntries.push({
      name,
      uri
    });
  }

  return calendarEntries;
};

const saveSyncInterval = (): SyncInterval => {
  const syncSettingsIntervalAutoElement = document.getElementById(
    "syncsettings-interval-auto"
  ) as HTMLInputElement | null;
  if (!syncSettingsIntervalAutoElement) {
    throw new Error("syncsettings-interval-auto not found");
  }

  const syncSettingsIntervalCronElement = document.getElementById(
    "syncsettings-interval-cron"
  ) as HTMLInputElement | null;
  if (!syncSettingsIntervalCronElement) {
    throw new Error("syncsettings-interval-cron not found");
  }

  const auto: boolean = syncSettingsIntervalAutoElement.checked;
  const cron: string = syncSettingsIntervalCronElement.value;

  if (auto && cron === "") {
    homey.alert('Value in "Cron expression" is invalid!');
    throw 'Value in "Cron expression" is invalid!';
  }

  return {
    auto,
    cron
  };
};

const saveEventLimit = (): SettingEventLimit => {
  const limitValue: number = parseInt(getTextInputValueById("eventlimit-value"), 10);
  const limitType: string = getTextInputValueById("eventlimit-type");

  if (Number.isNaN(limitValue)) {
    const errorMessage: string = `Value in '${homey.__("settings.syncsettings.eventlimit.legend")}' -> '${homey.__("settings.syncsettings.eventlimit.value")}' is invalid.\nExpecting only Numbers!`;
    homey.alert(errorMessage);
    throw errorMessage;
  }

  if (limitValue <= 0) {
    const errorMessage: string = `Value in '${homey.__("settings.syncsettings.eventlimit.legend")}' -> '${homey.__("settings.syncsettings.eventlimit.value")}' is invalid.\nExpecting greater than 0!`;
    homey.alert(errorMessage);
    throw errorMessage;
  }

  return {
    value: limitValue.toString(),
    type: limitType as SettingEventLimitType
  };
};

const saveSharedInputSetting = (setting: string): boolean | string => getSharedInputSettingValueById(setting);

const saveDateTimeFormat = (type: string): string => {
  const inputFieldId: string = `datetime-${type}`;
  const inputField = document.getElementById(inputFieldId) as HTMLInputElement | null;
  if (!inputField) {
    throw new Error(`${inputFieldId} not found`);
  }

  return inputField.value;
};

const renderUriFailedSetting = (settingsUris: string, settingsSyncInterval: string): void => {
  homey.get(settingsUris, (err: Error | null, uris: IcalSettingEntry[] | null) => {
    if (err) {
      hideError("uri");
      return homey.alert(err.message);
    }

    let text: string = "";
    if (uris !== null && Array.isArray(uris)) {
      uris.forEach((item: IcalSettingEntry) => {
        if (!item.failed) {
          return;
        }

        if (text === "") {
          text = `<h3>Uri errors</h3>${item.name} : ${item.failed}`;
          return;
        }

        text += `<br>${item.name} : ${item.failed}`;
      });
    }

    if (text !== "") {
      showError(text, "uri");
      return;
    }

    hideError("uri");
  });

  homey.get(settingsSyncInterval, (err: Error | null, interval: SyncInterval | null) => {
    if (err) {
      hideError("cron");
      return homey.alert(err.message);
    }

    let text: string = "";
    if (interval?.error) {
      text = `<b>${interval.error}</b>`;
    }

    if (text !== "") {
      showError(text, "cron");
      return;
    }

    hideError("cron");
  });
};

const hideError = (type?: "uri" | "cron"): void => {
  const uriErrorElement = document.getElementById("uri_error") as HTMLDivElement | null;
  if (!uriErrorElement) {
    throw new Error("uri_error not found");
  }

  const cronErrorElement = document.getElementById("cron_error") as HTMLDivElement | null;
  if (!cronErrorElement) {
    throw new Error("cron_error not found");
  }

  if (!type) {
    uriErrorElement.classList.add("error-section-hidden");
    uriErrorElement.classList.remove("error-section-show");
    cronErrorElement.classList.add("error-section-hidden");
    cronErrorElement.classList.remove("error-section-show");
    return;
  }

  if (type === "uri") {
    uriErrorElement.classList.add("error-section-hidden");
    uriErrorElement.classList.remove("error-section-show");
    return;
  }

  if (type === "cron") {
    cronErrorElement.classList.add("error-section-hidden");
    cronErrorElement.classList.remove("error-section-show");
  }
};

const showError = (text: string, type: "uri" | "cron"): void => {
  if (type === "uri") {
    const errorElement = document.getElementById("uri_error") as HTMLDivElement | null;
    if (!errorElement) {
      throw new Error("uri_error not found");
    }

    errorElement.innerHTML = `${homey.__("settings.uri_load_failure")}<br>${text}`;
    errorElement.classList.add("error-section-show");
    errorElement.classList.remove("error-section-hidden");
    return;
  }

  if (type === "cron") {
    const errorElement = document.getElementById("cron_error") as HTMLDivElement | null;
    if (!errorElement) {
      throw new Error("cron_error not found");
    }

    errorElement.innerHTML = text;
    errorElement.classList.add("error-section-show");
    errorElement.classList.remove("error-section-hidden");
  }
};

const renderCalendarColorRows = (
  calendarNames: string[],
  savedColors: Record<string, string>,
  defaultColor: string
): void => {
  const list = document.getElementById("calendarcolors-list") as HTMLDivElement | null;
  if (!list) {
    throw new Error("calendarcolors-list not found");
  }

  list.innerHTML = "";

  const names: string[] = calendarNames.filter((calendarName: string) => calendarName.length > 0);
  if (names.length === 0) {
    const empty: HTMLParagraphElement = document.createElement("p");
    empty.className = "calendarcolor-empty";
    empty.textContent = homey.__("settings.calendarColors.empty");
    list.appendChild(empty);
    return;
  }

  names.forEach((name: string) => {
    const row: HTMLDivElement = document.createElement("div");
    row.className = "calendarcolor-row";

    const label: HTMLLabelElement = document.createElement("label");
    label.textContent = name;
    label.className = "calendarcolor-name";

    const input: HTMLInputElement = document.createElement("input");
    input.type = "color";
    input.className = "calendarcolor-picker";
    input.value = savedColors[name] || defaultColor;
    input.dataset.calendarName = name;

    row.appendChild(label);
    row.appendChild(input);
    list.appendChild(row);
  });
};

const readCurrentCalendarNames = (): string[] => {
  const calendarsDivElement = document.getElementById("calendars") as HTMLDivElement | null;
  if (!calendarsDivElement) {
    throw new Error("calendars div not found");
  }

  const calendars: Element[] = unfuckHtmlFuck(calendarsDivElement.children);
  return calendars
    .filter((c: Element) => c.localName === "fieldset")
    .map((c: Element) => (c.children[3] as HTMLInputElement).value)
    .filter((n: string) => n.length > 0);
};

const readCurrentColors = (): Record<string, string> => {
  const inputs = document.querySelectorAll("#calendarcolors-list input[type=color]") as NodeListOf<HTMLInputElement>;
  const map: Record<string, string> = {};

  inputs.forEach((input: HTMLInputElement) => {
    if (!input.dataset.calendarName) {
      return;
    }

    map[input.dataset.calendarName] = input.value;
  });

  return map;
};

const unfuckHtmlFuck = (fucker: HTMLCollection): Element[] => {
  const fucky: Element[] = [];

  for (const fuck in fucker) {
    const fuckyFucker: Element | undefined = fucker[fuck];
    if (!fuckyFucker) {
      continue;
    }

    fucky.push(fuckyFucker);
  }

  return fucky;
};

window.onHomeyReady = onHomeyReady;
