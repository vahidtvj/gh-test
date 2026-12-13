import { AM_BANDWIDTHS, SSB_BANDWIDTHS } from "../bands";
import { radio } from "../ble/controller";
import { useAppStore } from "../stores/app";
import { useRadioStore } from "../stores/radio";
import { focusClass, panelClass, rangeClass } from "./controlStyles";

const rowClass =
  "grid min-h-12 grid-cols-[6rem_minmax(0,1fr)_3rem] items-center gap-2 text-sm";

export function ReceiverSettings() {
  const connection = useRadioStore((state) => state.connection);
  const band = useRadioStore((state) => state.band);
  const mode = useRadioStore((state) => state.mode);
  const rx = useRadioStore((state) => state.rxConfig);
  const bfo = useRadioStore((state) => state.bfo);
  const hasBfo = useRadioStore((state) =>
    state.availableCharacteristics.includes("bfo"),
  );
  const bfoRange = useAppStore((state) => state.settings.bfoRange);
  const connected = connection === "connected" || connection === "demo";
  const fm = band === 0;
  const ssb = mode >= 2;
  const bandwidths = ssb ? SSB_BANDWIDTHS : AM_BANDWIDTHS;

  return (
    <details className={`${panelClass} group p-0`}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 font-semibold [&::-webkit-details-marker]:hidden">
        <span
          className="flex size-8 items-center justify-center rounded-lg bg-panel-soft text-muted"
          aria-hidden="true"
        >
          <i className="fa-solid fa-sliders" />
        </span>
        Receiver settings
        <i
          className="fa-solid fa-chevron-down ml-auto text-xs text-muted motion-safe:transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <fieldset
        disabled={!connected}
        className="flex flex-col gap-1 px-4 pb-4 disabled:opacity-50"
      >
        <div className={rowClass}>
          <label htmlFor="bw">Bandwidth</label>
          <div className="relative col-span-2">
            <select
              id="bw"
              className={`min-h-11 w-full min-w-0 appearance-none rounded-lg border border-line bg-panel-soft px-3 pr-9 text-ink disabled:opacity-40 ${focusClass}`}
              disabled={fm}
              value={rx.bandwidth}
              onChange={(event) =>
                radio.setRxConfig({ bandwidth: Number(event.target.value) })
              }
            >
              {bandwidths.map((value, index) => (
                <option key={value} value={index}>
                  {String(value).includes(" ") ? value : `${value} kHz`}
                </option>
              ))}
            </select>
            <i
              className="fa-solid fa-chevron-down pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted"
              aria-hidden="true"
            />
          </div>
        </div>
        <div className={rowClass}>
          <label htmlFor="agc">Auto gain</label>
          <label
            className="flex min-h-11 w-11 items-center"
            aria-label="Auto gain toggle"
          >
            <input
              id="agc"
              className={`size-5 accent-accent ${focusClass}`}
              type="checkbox"
              checked={!!rx.agc}
              onChange={(event) =>
                radio.setRxConfig({ agc: event.target.checked ? 1 : 0 })
              }
            />
          </label>
          <span />
        </div>
        <div className={rowClass}>
          <label htmlFor="att">Attenuation</label>
          <input
            id="att"
            className={rangeClass}
            type="range"
            min="0"
            max="37"
            value={rx.attenuation}
            disabled={!!rx.agc}
            onChange={(event) =>
              radio.setRxConfig({ attenuation: Number(event.target.value) })
            }
          />
          <output className="text-right tabular-nums">{rx.attenuation}</output>
        </div>
        <div className={rowClass}>
          <label htmlFor="sm">Soft mute</label>
          <input
            id="sm"
            className={rangeClass}
            type="range"
            min="0"
            max="32"
            value={rx.softMute}
            onChange={(event) =>
              radio.setRxConfig({ softMute: Number(event.target.value) })
            }
          />
          <output className="text-right tabular-nums">{rx.softMute}</output>
        </div>
        <div className={rowClass}>
          <label htmlFor="bfo">BFO (SSB)</label>
          <input
            id="bfo"
            className={rangeClass}
            type="range"
            min={-bfoRange}
            max={bfoRange}
            step="10"
            value={bfo}
            disabled={!ssb || !hasBfo}
            onChange={(event) => radio.setBfo(Number(event.target.value))}
            onPointerDown={() => radio.setDragging("bfo", true)}
            onPointerUp={() => radio.setDragging("bfo", false)}
            onPointerCancel={() => radio.setDragging("bfo", false)}
            onKeyDown={() => radio.setDragging("bfo", true)}
            onBlur={() => radio.setDragging("bfo", false)}
          />
          <output className="text-right tabular-nums">{bfo}</output>
        </div>
      </fieldset>
    </details>
  );
}
