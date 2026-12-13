import { AM_STEPS, BANDS, FM_STEPS } from "../bands";
import { radio } from "../ble/controller";
import { useRadioStore } from "../stores/radio";
import {
  buttonClass,
  panelClass,
  pressedClass,
  rangeClass,
  sectionLabelClass,
} from "./controlStyles";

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
  const connected = connection === "connected" || connection === "demo";

  return (
    <fieldset
      disabled={!connected}
      className={`${panelClass} flex flex-col gap-4 disabled:opacity-50`}
    >
      <input
        className={rangeClass}
        aria-label="Tune"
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
      <div className="grid grid-cols-[minmax(0,1fr)_2.75rem_2.75rem_minmax(0,1fr)] gap-2">
        <button
          type="button"
          className={`${buttonClass} px-2`}
          aria-label="Seek down"
          disabled={mode >= 2 && !seek}
          onClick={() => radio.seek(seek ? 0 : -1)}
        >
          <i
            className={`fa-solid ${seek ? "fa-stop" : "fa-backward-fast"}`}
            aria-hidden="true"
          />
          {seek ? "Stop" : "Seek"}
        </button>
        <button
          type="button"
          className={`${buttonClass} size-11 px-0`}
          aria-label="Step down"
          onClick={() => radio.nudge(-1)}
        >
          <i className="fa-solid fa-minus" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`${buttonClass} size-11 px-0`}
          aria-label="Step up"
          onClick={() => radio.nudge(1)}
        >
          <i className="fa-solid fa-plus" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`${buttonClass} px-2`}
          aria-label="Seek up"
          disabled={mode >= 2 && !seek}
          onClick={() => radio.seek(seek ? 0 : 1)}
        >
          {seek ? "Stop" : "Seek"}
          <i
            className={`fa-solid ${seek ? "fa-stop" : "fa-forward-fast"}`}
            aria-hidden="true"
          />
        </button>
      </div>
      <div className={locked ? "pointer-events-none opacity-55" : ""}>
        <p className={sectionLabelClass}>
          <i className="fa-solid fa-arrows-left-right" aria-hidden="true" />
          Step
        </p>
        <div className="flex" role="group" aria-label="Step">
          {(fm ? FM_STEPS : AM_STEPS).map((value) => (
            <button
              key={value}
              type="button"
              className={`${buttonClass} ${pressedClass} flex-1 rounded-none px-1 text-sm shadow-none first:rounded-l-lg last:rounded-r-lg`}
              aria-pressed={step === value}
              onClick={() => radio.setStep(value)}
            >
              {value} <span className="text-[0.65rem] opacity-70">kHz</span>
            </button>
          ))}
        </div>
      </div>
      <label className="flex flex-col text-sm">
        <span className="flex items-center gap-2 font-medium">
          <i
            className="fa-solid fa-volume-high w-4 text-muted"
            aria-hidden="true"
          />
          Volume
          <output className="ml-auto rounded-md bg-panel-soft px-2 py-0.5 text-xs tabular-nums">
            {vol}
          </output>
        </span>
        <input
          className={rangeClass}
          type="range"
          min="0"
          max="100"
          step="1"
          value={vol}
          onChange={(event) => {
            if (mute) radio.setMute(0)
            radio.setVolume(Number(event.target.value))
          }}
          onPointerDown={() => radio.setDragging("vol", true)}
          onPointerUp={() => radio.setDragging("vol", false)}
          onPointerCancel={() => radio.setDragging("vol", false)}
          onKeyDown={() => radio.setDragging("vol", true)}
          onBlur={() => radio.setDragging("vol", false)}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={`${buttonClass} ${pressedClass}`}
          aria-pressed={!!mute}
          onClick={() => radio.setMute(mute ^ 1)}
        >
          <i
            className={`fa-solid ${mute ? "fa-volume-high" : "fa-volume-xmark"}`}
            aria-hidden="true"
          />
          {mute ? "Unmute" : "Mute"}
        </button>
        <button
          type="button"
          className={`${buttonClass} ${pressedClass}`}
          aria-pressed={!!power}
          onClick={() => radio.setPower(power ^ 1)}
        >
          <i className="fa-solid fa-power-off" aria-hidden="true" />
          {power ? "Power on" : "Power off"}
        </button>
      </div>
    </fieldset>
  );
}
