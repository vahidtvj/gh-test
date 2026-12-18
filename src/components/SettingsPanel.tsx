import { useEffect, useState } from "react";
import { useAppStore } from "../stores/app";
import { sectionLabelClass } from "./controlStyles";

const themeOptions = [
  { value: "system", label: "System", icon: "fa-display" },
  { value: "light", label: "Light", icon: "fa-sun" },
  { value: "dark", label: "Dark", icon: "fa-moon" },
] as const;

const stepOptions = [
  {
    value: "remember",
    label: "Remember per band",
    icon: "fa-clock-rotate-left",
  },
  { value: "band", label: "Use band default", icon: "fa-list-ol" },
] as const;

export function SettingsPanel() {
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const [wakeSupported] = useState(() => "wakeLock" in navigator);

  useEffect(() => {
    if (!settings.keepScreenOn || !wakeSupported) return undefined;
    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const request = () => {
      const nav = navigator as Navigator & {
        wakeLock?: {
          request: (
            type: "screen",
          ) => Promise<{ release: () => Promise<void> }>;
        };
      };
      nav.wakeLock
        ?.request("screen")
        .then((lock) => {
          if (cancelled) void lock.release().catch(() => undefined);
          else sentinel = lock;
        })
        .catch(() => undefined);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") request();
    };

    request();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      void sentinel?.release().catch(() => undefined);
    };
  }, [settings.keepScreenOn, wakeSupported]);

  return (
    <section aria-labelledby="settings-heading" className="flex flex-col gap-4">
      <h2 id="settings-heading" className={sectionLabelClass + " mb-0"}>
        <i className="fa-solid fa-gear" aria-hidden="true" />
        Settings
      </h2>
      <div className="flex flex-col gap-4">
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
          <span>
            <span className="block font-medium">Auto-reconnect</span>
            <span className="text-xs text-muted">
              Retry a dropped connection with backoff
            </span>
          </span>
          <input
            type="checkbox"
            className="size-5 accent-accent"
            checked={settings.autoReconnect}
            onChange={(event) =>
              updateSettings({ autoReconnect: event.target.checked })
            }
          />
        </label>

        {wakeSupported && (
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
            <span>
              <span className="block font-medium">Keep screen on</span>
              <span className="text-xs text-muted">
                Hold a wake lock while the radio is open
              </span>
            </span>
            <input
              type="checkbox"
              className="size-5 accent-accent"
              checked={settings.keepScreenOn}
              onChange={(event) =>
                updateSettings({ keepScreenOn: event.target.checked })
              }
            />
          </label>
        )}

        <fieldset>
          <legend className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-wider text-muted uppercase">
            <i className="fa-solid fa-circle-half-stroke" aria-hidden="true" />
            Theme
          </legend>
          <div
            className="flex rounded-lg bg-panel-soft p-1"
            role="group"
            aria-label="Theme"
          >
            {themeOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md text-sm ${settings.theme === option.value ? "bg-panel font-medium shadow-sm" : "text-muted"}`}
                aria-pressed={settings.theme === option.value}
                onClick={() => updateSettings({ theme: option.value })}
              >
                <i className={`fa-solid ${option.icon}`} aria-hidden="true" />
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-wider text-muted uppercase">
            <i className="fa-solid fa-timeline" aria-hidden="true" />
            Default step
          </legend>
          <div
            className="flex rounded-lg bg-panel-soft p-1"
            role="group"
            aria-label="Default step behavior"
          >
            {stepOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-2 text-sm ${settings.defaultStepBehavior === option.value ? "bg-panel font-medium shadow-sm" : "text-muted"}`}
                aria-pressed={settings.defaultStepBehavior === option.value}
                onClick={() =>
                  updateSettings({ defaultStepBehavior: option.value })
                }
              >
                <i className={`fa-solid ${option.icon}`} aria-hidden="true" />
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex flex-col gap-1 text-sm">
          <span className="flex items-center justify-between gap-2">
            <span className="font-medium">BFO slider range</span>
            <output className="tabular-nums text-muted">
              ±{settings.bfoRange} Hz
            </output>
          </span>
          <input
            type="number"
            min={100}
            max={5000}
            step={100}
            className="h-11 rounded-lg border border-line bg-panel-soft px-3 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
            value={settings.bfoRange}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (Number.isFinite(value))
                updateSettings({
                  bfoRange: Math.min(
                    5000,
                    Math.max(100, Math.round(value / 100) * 100),
                  ),
                });
            }}
          />
        </label>
      </div>
    </section>
  );
}
