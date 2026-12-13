import { useState } from "react";
import { BANDS, MODES } from "../bands";
import type { BandGroup, Mode } from "../bands";
import { radio } from "../ble/controller";
import { useRadioStore } from "../stores/radio";
import {
  buttonClass,
  panelClass,
  pressedClass,
  sectionLabelClass,
} from "./controlStyles";

export function BandControls() {
  const connection = useRadioStore((state) => state.connection);
  const selectedBand = useRadioStore((state) => state.band);
  const selectedMode = useRadioStore((state) => state.mode);
  const caps = useRadioStore((state) => state.caps);
  const locked = useRadioStore((state) => state.lockedKey !== null);
  const [group, setGroup] = useState<BandGroup>("bc");
  const connected = connection === "connected" || connection === "demo";
  const fm = selectedBand === 0;

  return (
    <fieldset
      disabled={!connected}
      className={`${panelClass} flex flex-col gap-5 disabled:opacity-50`}
    >
      <div className={locked ? "pointer-events-none opacity-55" : ""}>
        <p className={sectionLabelClass}>
          <i className="fa-solid fa-tower-broadcast" aria-hidden="true" />
          Band
        </p>
        <div
          className="flex rounded-lg bg-panel-soft p-1"
          role="group"
          aria-label="Band group"
        >
          {(["bc", "ham"] as const).map((item) => (
            <button
              key={item}
              type="button"
              className={`${buttonClass} flex-1 border-transparent bg-transparent px-1 text-sm shadow-none aria-pressed:border-line aria-pressed:bg-panel aria-pressed:text-ink aria-pressed:shadow-xs`}
              aria-pressed={group === item}
              onClick={() => setGroup(item)}
            >
              <i
                className={`fa-solid ${item === "bc" ? "fa-tower-cell" : "fa-headset"}`}
                aria-hidden="true"
              />
              {item === "bc" ? "Broadcast" : "Ham and CB"}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {BANDS.map(
            (band, index) =>
              band.group === group && (
                <button
                  key={band.name}
                  type="button"
                  className={`${buttonClass} ${pressedClass} flex min-h-14 flex-col items-center justify-center gap-0 px-0.5 py-1 text-sm shadow-none`}
                  aria-pressed={selectedBand === index}
                  onClick={() => radio.setBand(index, true)}
                >
                  {band.label}
                  <small className="text-[0.65rem] font-normal opacity-65">
                    {index === 0 ? "64-108 MHz" : `${band.min}-${band.max}`}
                  </small>
                </button>
              ),
          )}
        </div>
      </div>
      <div className={locked ? "pointer-events-none opacity-55" : ""}>
        <p className={sectionLabelClass}>
          <i className="fa-solid fa-wave-square" aria-hidden="true" />
          Mode
        </p>
        <div className="flex" role="group" aria-label="Mode">
          {MODES.map((mode, index) => (
            <button
              key={mode}
              type="button"
              className={`${buttonClass} ${pressedClass} flex-1 rounded-none px-1 shadow-none first:rounded-l-lg last:rounded-r-lg`}
              aria-pressed={selectedMode === index}
              disabled={index === 0 ? !fm : fm || (index > 1 && !caps)}
              onClick={() => radio.setMode(index as Mode)}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
