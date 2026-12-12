import { AM_BANDWIDTHS, SSB_BANDWIDTHS } from "../bands";
import { radio } from "../ble/controller";
import { useAppStore } from "../stores/app";
import { useRadioStore } from "../stores/radio";
import { focusClass, rangeClass } from "./controlStyles";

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
    <details className="border-t border-[#aeb3a6] pt-1">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
        Receiver settings
      </summary>
      <fieldset
        disabled={!connected}
        className="flex flex-col gap-1 disabled:opacity-50"
      >
        <div className="grid min-h-11 grid-cols-[6rem_minmax(0,1fr)_3rem] items-center gap-2 text-sm">
          <label htmlFor="bw">Bandwidth</label>
          <select
            id="bw"
            className={`min-h-11 min-w-0 bg-transparent ${focusClass}`}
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
          <span />
        </div>
        <div className="grid min-h-11 grid-cols-[6rem_minmax(0,1fr)_3rem] items-center gap-2 text-sm">
          <label htmlFor="agc">Auto gain</label>
          <input
            id="agc"
            className={`h-11 w-6 accent-[#2a4fd6] ${focusClass}`}
            type="checkbox"
            checked={!!rx.agc}
            onChange={(event) =>
              radio.setRxConfig({ agc: event.target.checked ? 1 : 0 })
            }
          />
          <span />
        </div>
        <div className="grid min-h-11 grid-cols-[6rem_minmax(0,1fr)_3rem] items-center gap-2 text-sm">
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
        <div className="grid min-h-11 grid-cols-[6rem_minmax(0,1fr)_3rem] items-center gap-2 text-sm">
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
        <div className="grid min-h-11 grid-cols-[6rem_minmax(0,1fr)_3rem] items-center gap-2 text-sm">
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
