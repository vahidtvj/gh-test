import { useEffect, useState } from "react";
import { radio } from "./ble/controller";
import { BandControls } from "./components/BandControls";
import { buttonClass, primaryButtonClass } from "./components/controlStyles";
import { RadioDisplay } from "./components/RadioDisplay";
import { ReceiverSettings } from "./components/ReceiverSettings";
import { SavedChannels } from "./components/SavedChannels";
import { SettingsPanel } from "./components/SettingsPanel";
import { TuningControls } from "./components/TuningControls";
import { useAppStore } from "./stores/app";
import { useRadioStore } from "./stores/radio";

const initialNote = (): string => {
  if (!navigator.bluetooth) {
    return "Web Bluetooth is not available. Use Chrome or Edge on Android or desktop (not iOS). Demo still works.";
  }
  if (!window.isSecureContext) return "Web Bluetooth needs HTTPS or localhost.";
  return "";
};

export default function App() {
  const connection = useRadioStore((state) => state.connection);
  const storedNote = useRadioStore((state) => state.note);
  const [unavailableNote] = useState(initialNote);
  const theme = useAppStore((state) => state.settings.theme);
  const connected = connection === "connected" || connection === "demo";

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      root.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && media.matches),
      );
    };
    apply();
    if (theme !== "system") return;
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  return (
    <div className="min-h-screen bg-shell text-ink">
      <main className="mx-auto grid w-full max-w-md grid-cols-1 content-start gap-4 p-4 sm:p-6 lg:max-w-5xl lg:grid-cols-2 lg:items-start">
        <header className="flex min-w-0 flex-wrap items-center gap-2 pb-1 lg:col-span-2">
          <div className="mr-auto flex items-center gap-3">
            <span
              className="flex size-11 items-center justify-center rounded-xl bg-screen text-lg text-screen-ink shadow-sm"
              aria-hidden="true"
            >
              <i className="fa-solid fa-radio" />
            </span>
            <div>
              <h1 className="text-lg leading-tight font-bold tracking-tight">
                Pocket Radio
              </h1>
              <p className="text-xs text-muted">Web Bluetooth receiver</p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${connected ? "border-green-700/30 bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200" : "border-line bg-panel text-muted"}`}
            role="status"
          >
            <span
              className={`size-1.5 rounded-full ${connected ? "bg-green-600" : connection === "connecting" ? "bg-amber-500" : "bg-muted"}`}
              aria-hidden="true"
            />
            {connection === "demo"
              ? "Demo device"
              : connection === "connected"
                ? "Connected"
                : connection === "connecting"
                  ? "Connecting..."
                  : "Disconnected"}
          </span>
          <button
            type="button"
            className={connected ? primaryButtonClass : buttonClass}
            disabled={connection === "connecting" || !!unavailableNote}
            onClick={() =>
              connected ? radio.disconnect() : void radio.connectBluetooth()
            }
          >
            <i
              className={`fa-solid ${connected ? "fa-plug-circle-xmark" : "fa-plug"}`}
              aria-hidden="true"
            />
            {connected ? "Disconnect" : "Connect"}
          </button>
          <button
            type="button"
            className={buttonClass}
            disabled={connection === "connecting"}
            onClick={() =>
              connection === "demo"
                ? radio.disconnect()
                : void radio.startDemo()
            }
          >
            <i className="fa-solid fa-flask" aria-hidden="true" />
            Demo
          </button>
        </header>

        <div className="flex min-w-0 flex-col gap-4">
          <RadioDisplay />
          <TuningControls />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <BandControls />
          <SavedChannels />
          <ReceiverSettings />
          <SettingsPanel />
        </div>
        <p
          className="min-h-5 text-sm break-words text-[#8a2a1a] lg:col-span-2 dark:text-red-300"
          role="status"
        >
          {[unavailableNote, storedNote].filter(Boolean).join(" | ")}
        </p>
      </main>
    </div>
  );
}
