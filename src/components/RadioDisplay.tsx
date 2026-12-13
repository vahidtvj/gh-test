import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { BANDS, MODES, bandForFrequency, clamp } from "../bands";
import { radio } from "../ble/controller";
import { useRadioStore } from "../stores/radio";
import { buttonClass } from "./controlStyles";

export function RadioDisplay() {
  const connection = useRadioStore((state) => state.connection);
  const freq = useRadioStore((state) => state.freq);
  const band = useRadioStore((state) => state.band);
  const mode = useRadioStore((state) => state.mode);
  const power = useRadioStore((state) => state.power);
  const seek = useRadioStore((state) => state.seek);
  const rssi = useRadioStore((state) => state.rssi);
  const snr = useRadioStore((state) => state.snr);
  const stereo = useRadioStore((state) => state.stereo);
  const rds = useRadioStore((state) => state.rds);
  const battery = useRadioStore((state) => state.battery);
  const charging = useRadioStore((state) => state.charging);
  const [editing, setEditing] = useState(false);
  const [entry, setEntry] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const connected = connection === "connected" || connection === "demo";
  const current = BANDS[band];
  const fm = band === 0;
  const formatted = fm
    ? (freq / 1000).toFixed(2)
    : freq.toLocaleString("en-US");
  const suggestedBand = bandForFrequency(freq);
  const batteryKnown = battery !== null || charging !== null;
  const batteryLabel = charging
    ? "Charging; battery level unavailable"
    : battery === null
      ? "Battery not charging"
      : `Battery ${battery}%`;

  useEffect(() => {
    if (editing) input.current?.focus();
  }, [editing]);

  const submitFrequency = (event: FormEvent) => {
    event.preventDefault();
    const value = Number.parseFloat(entry.replace(",", "."));
    if (!value) {
      useRadioStore.getState().setNote("Type a frequency, e.g. 98.8 or 6000");
      return;
    }
    setEditing(false);
    useRadioStore.getState().setNote("");
    radio.tuneTo(
      (value >= 64 && value <= 108) || value < 30 ? value * 1000 : value,
      true,
    );
  };

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border border-white/10 bg-screen px-4 py-5 text-screen-ink shadow-lg motion-safe:transition-opacity sm:px-5 ${!connected || !power ? "opacity-45" : ""}`}
      aria-label="Radio display"
    >
      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <button
            type="button"
            title="Tap to type a frequency"
            className="max-w-full rounded-none text-left text-[clamp(2.7rem,12vw,3.6rem)] leading-none font-light tracking-tight tabular-nums focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={() => {
              setEntry("");
              setEditing(true);
            }}
          >
            {formatted}
          </button>
          <span className="ml-1 text-lg text-screen-dim">
            {fm ? "MHz" : "kHz"}
          </span>
        </div>
        <div className="shrink-0 text-right text-sm text-screen-dim">
          <span>{current.label}</span>
          <b className="ml-1 rounded border border-current px-1.5 py-0.5 text-xs font-medium">
            {MODES[mode] ?? ""}
          </b>
        </div>
      </div>

      {editing && (
        <form className="mt-3 flex gap-1.5" onSubmit={submitFrequency}>
          <input
            ref={input}
            className="h-11 min-w-0 flex-1 rounded-lg border-2 border-screen-ink bg-screen-deep px-2 text-2xl text-screen-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
            type="text"
            inputMode="decimal"
            enterKeyHint="go"
            autoComplete="off"
            aria-label="Frequency"
            placeholder={fm ? "MHz" : "kHz"}
            value={entry}
            onChange={(event) => setEntry(event.target.value)}
          />
          <button
            className={`${buttonClass} border-screen-ink bg-screen-ink text-screen`}
            type="submit"
            aria-label="Tune frequency"
          >
            <i className="fa-solid fa-arrow-right" aria-hidden="true" />
            <span className="hidden sm:inline">Go</span>
          </button>
          <button
            className={`${buttonClass} border-screen-dim bg-transparent px-3 text-screen-ink hover:bg-screen-deep`}
            type="button"
            aria-label="Cancel"
            onClick={() => setEditing(false)}
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </form>
      )}

      <div
        className="relative mt-5 mb-4 h-8 bg-[repeating-linear-gradient(90deg,var(--color-screen-dim)_0_1px,transparent_1px_10%),repeating-linear-gradient(90deg,var(--color-screen-dim)_0_1px,transparent_1px_2%)] bg-[length:100%_14px,100%_7px] bg-bottom bg-no-repeat"
        aria-hidden="true"
      >
        <div
          className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-needle shadow-[0_0_5px_var(--color-needle)]"
          style={{
            left: `${clamp((freq - current.min) / (current.max - current.min), 0, 1) * 100}%`,
          }}
        />
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-screen-dim tabular-nums">
        <span>
          Signal <b className="font-medium text-screen-ink">{rssi} dBµV</b>
        </span>
        <div
          className="h-1.5 min-w-15 flex-1 self-center overflow-hidden rounded-full bg-screen-deep"
          aria-hidden="true"
        >
          <div
            className="h-full rounded-full bg-screen-ink"
            style={{ width: `${clamp(rssi / 64, 0, 1) * 100}%` }}
          />
        </div>
        <span>
          SNR <b className="font-medium text-screen-ink">{snr} dB</b>
        </span>
        <span>{fm ? (stereo ? "Stereo" : "Mono") : ""}</span>
      </div>
      <div
        className="mt-3 flex min-h-6 items-center gap-2 pr-18 text-sm"
        title={rds}
      >
        <i
          className="fa-solid fa-tower-broadcast text-xs text-screen-dim"
          aria-hidden="true"
        />
        <span className="truncate">{rds}</span>
      </div>

      {batteryKnown && (
        <div
          className={`absolute right-4 bottom-4 flex items-center gap-1.5 text-xs ${charging ? "text-[#f2d06b]" : "text-screen-dim"}`}
          title={batteryLabel}
          aria-label={batteryLabel}
        >
          {charging ? (
            <i className="fa-solid fa-plug-circle-bolt text-base" aria-hidden="true" />
          ) : (
            <>
              <span
                className="relative h-3 w-6 rounded-sm border border-current p-0.5 after:absolute after:top-0.5 after:-right-1 after:h-1.5 after:w-0.5 after:bg-current"
                aria-hidden="true"
              >
                <span
                  className="block h-full bg-current"
                  style={{ width: `${battery ?? 0}%` }}
                />
              </span>
              <span>{battery === null ? "" : `${battery}%`}</span>
            </>
          )}
        </div>
      )}

      {!seek && band === 1 && suggestedBand !== 1 && (
        <button
          type="button"
          className="mt-1 min-h-11 text-sm text-screen-ink underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={() => radio.setBand(suggestedBand, true)}
        >
          In {BANDS[suggestedBand].label}, switch band
        </button>
      )}
    </section>
  );
}
