import { AM_STEPS, BANDS, FM_STEPS, MODES } from "./bands";
import type { Mode } from "./bands";
import type { SavedChannel } from "./stores/app";

export const formatChannelFrequency = (
  channel: Pick<SavedChannel, "band" | "freqKhz">,
): string =>
  channel.band === 0
    ? `${(channel.freqKhz / 1000).toFixed(2)} MHz`
    : `${channel.freqKhz} kHz`;

export const suggestChannelName = (rds: string, freqKhz: number): string => {
  const station = rds.trim();
  if (station && station !== "-") return station.slice(0, 80);
  return freqKhz >= 64000
    ? `FM ${(freqKhz / 1000).toFixed(2)}`
    : `${freqKhz} kHz`;
};

export const serializeChannels = (channels: readonly SavedChannel[]): string =>
  JSON.stringify({ version: 1, channels }, null, 2);

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const integer = (value: unknown, min: number, max: number): number | null =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max
    ? value
    : null;

export const parseChannelsJson = (json: string): SavedChannel[] => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("File is not valid JSON");
  }

  const container = record(parsed);
  const rawChannels = Array.isArray(parsed) ? parsed : container?.channels;
  if (!Array.isArray(rawChannels))
    throw new Error("Expected an array of channels");
  if (rawChannels.length > 500)
    throw new Error("Too many channels (maximum 500)");

  return rawChannels.map((value, index) => {
    const item = record(value);
    if (!item) throw new Error(`Channel ${index + 1} is not an object`);
    const band = integer(item.band, 0, BANDS.length - 1);
    const freqKhz =
      band === null
        ? null
        : integer(item.freqKhz, BANDS[band].min, BANDS[band].max);
    const mode = integer(item.mode, 0, MODES.length - 1) as Mode | null;
    const step = integer(item.step, 1, 1000);
    const allowedSteps = band === 0 ? FM_STEPS : AM_STEPS;
    const name = typeof item.name === "string" ? item.name.trim() : "";

    if (band === null)
      throw new Error(`Channel ${index + 1} has an invalid band`);
    if (freqKhz === null)
      throw new Error(
        `Channel ${index + 1} has a frequency outside ${BANDS[band].label}`,
      );
    if (mode === null)
      throw new Error(`Channel ${index + 1} has an invalid mode`);
    if (step === null || !allowedSteps.includes(step as never))
      throw new Error(`Channel ${index + 1} has an invalid step`);
    if (!name) throw new Error(`Channel ${index + 1} has no name`);

    return {
      id: crypto.randomUUID(),
      name: name.slice(0, 80),
      band,
      freqKhz,
      mode,
      step,
    };
  });
};
