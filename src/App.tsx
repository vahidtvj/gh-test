import { useState } from "react";
import { radio } from "./ble/controller";
import { BandControls } from "./components/BandControls";
import { buttonClass } from "./components/controlStyles";
import { RadioDisplay } from "./components/RadioDisplay";
import { ReceiverSettings } from "./components/ReceiverSettings";
import { TuningControls } from "./components/TuningControls";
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
  const connected = connection === "connected" || connection === "demo";

  return (
    <main className="mx-auto grid min-h-screen w-full max-w-md grid-cols-1 content-start gap-4 bg-[#d6d9cf] p-4 text-[#1d2421] lg:max-w-5xl lg:grid-cols-2 lg:items-start">
      <header className="flex min-w-0 flex-wrap items-center gap-2 lg:col-span-2">
        <h1 className="mr-auto text-lg font-semibold">Pocket Radio</h1>
        <span
          className={`rounded-full border px-2 py-1 text-xs ${connected ? "border-green-700 bg-green-200" : "border-stone-500"}`}
          role="status"
        >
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
          className={`${buttonClass} ${connected ? "bg-[#1d2421] text-[#d6d9cf]" : ""}`}
          disabled={connection === "connecting" || !!unavailableNote}
          onClick={() =>
            connected ? radio.disconnect() : void radio.connectBluetooth()
          }
        >
          {connected ? "Disconnect" : "Connect"}
        </button>
        <button
          type="button"
          className={buttonClass}
          disabled={connection === "connecting"}
          onClick={() =>
            connection === "demo" ? radio.disconnect() : void radio.startDemo()
          }
        >
          Demo
        </button>
      </header>

      <div className="flex min-w-0 flex-col gap-4">
        <RadioDisplay />
        <TuningControls />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <BandControls />
        <ReceiverSettings />
      </div>
      <p
        className="min-h-5 text-sm break-words text-[#8a2a1a] lg:col-span-2"
        role="status"
      >
        {[unavailableNote, storedNote].filter(Boolean).join(" | ")}
      </p>
    </main>
  );
}
