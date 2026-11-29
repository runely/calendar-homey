type ErrorCallback = (error: Error | null) => void;
type ValueCallback<T> = (error: Error | null, value: T) => void;

export type HomeySettingsAlertIcon = "error" | "info";
export type HomeySettingsConfirmIcon = "warning" | "info";

/**
 * The `Homey` object passed to `onHomeyReady` on an app settings page (provided by `/homey.js`).
 * `@types/homey` ships a `HomeySettings` interface, but it is typed with `Function`/`any`; this is the strict version.
 */
export type HomeySettings = {
  ready: () => void;
  __: (key: string, tokens?: Record<string, string | number>) => string;
  get: <T = unknown>(key: string, callback: ValueCallback<T | null>) => void;
  set: (key: string, value: unknown, callback: ErrorCallback) => void;
  unset: (key: string, callback: ErrorCallback) => void;
  alert: (message: string, icon?: HomeySettingsAlertIcon | null, callback?: () => void) => void;
  confirm: (message: string, icon: HomeySettingsConfirmIcon | null, callback: ValueCallback<boolean>) => void;
  on: (event: string, callback: (...args: unknown[]) => void) => void;
};

export type SelectOption<T extends string = string> = {
  value: T;
  text: string;
};
