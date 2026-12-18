export interface EibiEntry {
  id: string;
  /** Frequency in kHz, may be fractional below 1 MHz (e.g. 19.58). */
  freqKhz: number;
  start: string;
  stop: string;
  /** Raw days field, e.g. "Mo,Sa", "Tu-Fr", or "" for daily. */
  days: string;
  itu: string;
  station: string;
  lang: string;
  target: string;
  /** Relay path from the remarks column, e.g. "USA-o" in "/USA-o". */
  via: string;
  /** Transmitter/site code from the remarks column, e.g. "o". */
  site: string;
  /** No-speech mode hint, e.g. "CW" for "-CW". */
  modeHint: string;
  /** Power code column. */
  power: string;
}

const FREQ_TOKEN = /^(\d+(?:\.\d+)?)([A-Za-z-]*)(?:\/(\S+))?$/;

export const parseFrequencyToken = (
  token: string,
): { freqKhz: number; site: string; via: string } | null => {
  const match = token.match(FREQ_TOKEN);
  if (!match) return null;
  const freqKhz = Number(match[1]);
  if (!Number.isFinite(freqKhz) || freqKhz <= 0) return null;
  return { freqKhz, site: match[2] ?? "", via: match[3] ?? "" };
};

/**
 * Parses the EiBi schedule CSV (sked-b26.csv). Columns:
 * kHz;Time(UTC);Days;ITU;Station;Lng;Target;Remarks;P;Start;Stop
 * The remarks column holds either a relay path ("/USA-o") or a site code.
 */
export function parseScheduleCsv(raw: string): EibiEntry[] {
  const entries: EibiEntry[] = [];
  const lines = raw.replace(/\r/g, "").split("\n");
  let index = 0;

  for (const line of lines) {
    if (!line.trim()) continue;
    const cols = line.split(";");
    // Header line: "kHz:75;Time(UTC):93;..."
    if (cols[0].startsWith("kHz")) continue;
    if (cols.length < 7) continue;

    const [
      khz,
      time,
      days,
      itu,
      station,
      lng,
      target,
      remarks = "",
      power = "",
    ] = cols;
    const freqKhz = Number(khz);
    if (!Number.isFinite(freqKhz) || freqKhz <= 0) continue;
    const timeMatch = time.match(/^(\d{4})-(\d{4})$/);
    if (!timeMatch) continue;

    let lang = lng.trim();
    let modeHint = "";
    if (lang.startsWith("-")) {
      modeHint = lang.slice(1).toUpperCase();
      lang = "";
    }

    const remark = remarks.trim();
    const via = remark.startsWith("/") ? remark.slice(1) : "";
    const site = remark && !via ? remark : "";

    entries.push({
      id: `eibi-${index++}`,
      freqKhz,
      start: timeMatch[1],
      stop: timeMatch[2],
      days: days.trim(),
      itu: itu.trim(),
      station: station.trim(),
      lang,
      target: target.trim(),
      via,
      site,
      modeHint,
      power: power.trim(),
    });
  }
  return entries;
}

export const formatEibiFrequency = (freqKhz: number): string => {
  if (freqKhz >= 64000) return `${(freqKhz / 1000).toFixed(2)} MHz`;
  if (Number.isInteger(freqKhz)) return `${freqKhz} kHz`;
  return `${freqKhz.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")} kHz`;
};

export const formatEibiTime = (
  entry: Pick<EibiEntry, "start" | "stop">,
): string =>
  `${entry.start.slice(0, 2)}:${entry.start.slice(2)}-${entry.stop.slice(0, 2)}:${entry.stop.slice(2)}`;

/** Lowercase haystack for searching. */
export const eibiHaystack = (entry: EibiEntry): string => {
  const mhz = entry.freqKhz >= 1000 ? (entry.freqKhz / 1000).toFixed(3) : "";
  return `${entry.station} ${entry.itu} ${entry.lang} ${entry.target} ${entry.freqKhz} ${mhz} ${entry.days} ${entry.site} ${entry.via} ${entry.modeHint}`.toLowerCase();
};
