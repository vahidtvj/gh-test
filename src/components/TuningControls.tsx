import { AM_STEPS, BANDS, FM_STEPS } from "../bands";
import { radio } from "../ble/controller";
import { useRadioStore } from "../stores/radio";
import { buttonClass, pressedClass, rangeClass } from "./controlStyles";

export function TuningControls() {
  const connection = useRadioStore((state) => state.connection);
  const freq = useRadioStore((state) => state.freq);
  const vol = useRadioStore((state) => state.vol);
  const band = useRadioStore((state) => state.band);
  const mode = useRadioStore((state) => state.mode);
  const seek = useRadioStore((state) => state.seek);
  const step = useRadioStore((state) => state.step);
  const locked = useRadioStore((state) => state.lockedKey !== null);
  const mute = useRadioStore((state) => state.mute);
  const power = useRadioStore((state) => state.power);
  const current = BANDS[band];
  const fm = band === 0;
  const formatted = fm
    ? (freq / 1000).toFixed(2)
    : freq.toLocaleString("en-US");
  const connected = connection === "connected" || connection === "demo";

  return (
    <fieldset
      disabled={!connected}
      className="flex flex-col gap-3 disabled:opacity-50"
    >
      <label className="flex flex-col text-sm">
        <span>
          Tune{" "}
          <output className="float-right tabular-nums">
            {formatted} {fm ? "MHz" : "kHz"}
          </output>
        </span>
        <input
          className={rangeClass}
          type="range"
          min={current.min}
          max={current.max}
          step={step}
          value={freq}
          onChange={(event) => radio.tuneTo(Number(event.target.value))}
          onPointerDown={() => radio.setDragging("tune", true)}
          onPointerUp={() => radio.setDragging("tune", false)}
          onPointerCancel={() => radio.setDragging("tune", false)}
          onKeyDown={() => radio.setDragging("tune", true)}
          onBlur={() => radio.setDragging("tune", false)}
        />
      </label>
      <div className="flex gap-2">
        <button
          type="button"
          className={`${buttonClass} flex-1 px-1`}
          disabled={mode >= 2 && !seek}
          onClick={() => radio.seek(seek ? 0 : -1)}
        >
          {seek ? "Stop" : "Seek down"}
        </button>
        <button
          type="button"
          className={`${buttonClass} flex-1`}
          aria-label="Step down"
          onClick={() => radio.nudge(-1)}
        >
          −
        </button>
        <button
          type="button"
          className={`${buttonClass} flex-1`}
          aria-label="Step up"
          onClick={() => radio.nudge(1)}
        >
          +
        </button>
        <button
          type="button"
          className={`${buttonClass} flex-1 px-1`}
          disabled={mode >= 2 && !seek}
          onClick={() => radio.seek(seek ? 0 : 1)}
        >
          {seek ? "Stop" : "Seek up"}
        </button>
      </div>
      <div className={locked ? "pointer-events-none opacity-55" : ""}>
        <p className="mb-1 text-xs text-[#55604f]">Step</p>
        <div className="flex" role="group" aria-label="Step">
          {(fm ? FM_STEPS : AM_STEPS).map((value) => (
            <button
              key={value}
              type="button"
              className={`${buttonClass} ${pressedClass} flex-1 rounded-none px-1 text-sm first:rounded-l-md last:rounded-r-md`}
              aria-pressed={step === value}
              onClick={() => radio.setStep(value)}
            >
              {value} kHz
            </button>
          ))}
        </div>
      </div>
      <label className="flex flex-col text-sm">
        <span>
          Volume <output className="float-right tabular-nums">{vol}</output>
        </span>
        <input
          className={rangeClass}
          type="range"
          min="0"
          max="100"
          step="1"
          value={vol}
          onChange={(event) => radio.setVolume(Number(event.target.value))}
          onPointerDown={() => radio.setDragging("vol", true)}
          onPointerUp={() => radio.setDragging("vol", false)}
          onPointerCancel={() => radio.setDragging("vol", false)}
          onKeyDown={() => radio.setDragging("vol", true)}
          onBlur={() => radio.setDragging("vol", false)}
        />
      </label>
      <div className="flex gap-2">
        <button
          type="button"
          className={`${buttonClass} ${pressedClass} flex-1`}
          aria-pressed={!!mute}
          onClick={() => radio.setMute(mute ^ 1)}
        >
          {mute ? "Unmute" : "Mute"}
        </button>
        <button
          type="button"
          className={`${buttonClass} ${pressedClass} flex-1`}
          aria-pressed={!!power}
          onClick={() => radio.setPower(power ^ 1)}
        >
          {power ? "Power: on" : "Power: off"}
        </button>
      </div>
    </fieldset>
  );
}
