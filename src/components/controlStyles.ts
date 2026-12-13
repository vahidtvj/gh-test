export const focusClass =
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent";

export const buttonClass = `inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 font-medium shadow-xs motion-safe:transition-colors motion-safe:hover:border-muted motion-safe:hover:brightness-95 disabled:cursor-default disabled:opacity-40 ${focusClass}`;

export const primaryButtonClass = `inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg border border-ink bg-ink px-3 py-2 font-medium text-panel shadow-xs motion-safe:transition motion-safe:hover:brightness-125 disabled:cursor-default disabled:opacity-40 ${focusClass}`;

export const pressedClass =
  "aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-panel";

export const rangeClass = `h-11 w-full min-w-0 cursor-pointer accent-accent disabled:cursor-default disabled:opacity-40 ${focusClass}`;

export const panelClass =
  "rounded-2xl border border-line bg-panel p-4 shadow-sm";

export const sectionLabelClass =
  "mb-2 flex items-center gap-2 text-xs font-semibold tracking-wider text-muted uppercase";
