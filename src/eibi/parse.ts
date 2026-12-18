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
  /** Persistence code column (0-8, 90+ = utility). */
  persistence: number | null;
  /** Start date DDMM (stripped of [bracket] suffix), when present. */
  startDate: string;
  /** End date DDMM (stripped of [bracket] suffix), when present. */
  stopDate: string;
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
      persistence: (() => {
        const p = Number(cols[8]);
        return Number.isFinite(p) && cols[8].trim() !== "" ? p : null;
      })(),
      startDate: (cols[9] ?? "").replace(/\[.*\]/g, "").trim(),
      stopDate: (cols[10] ?? "").replace(/\[.*\]/g, "").trim(),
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

const localHHMM = (hhmm: string): string => {
  if (hhmm === "2400") return "24:00";
  const now = new Date();
  const at = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      Number(hhmm.slice(0, 2)),
      Number(hhmm.slice(2)),
    ),
  );
  return at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

/** Local wall-clock equivalent of the entry's UTC transmission window. */
export const formatEibiTimeLocal = (
  entry: Pick<EibiEntry, "start" | "stop">,
): string => `${localHHMM(entry.start)}-${localHHMM(entry.stop)}`;

const normalizeName = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Saved names like "6300 kHz" or "FM 88.50" carry no station identity. */
const isGenericName = (normalized: string): boolean =>
  /^(fm )?[\d ]+(khz|mhz)?$/.test(normalized);

/** Loose station-name match: containment, or most saved-name tokens present. */
export const stationNameMatches = (
  channelName: string,
  station: string,
): boolean => {
  const a = normalizeName(channelName);
  const b = normalizeName(station);
  if (!a || !b) return true;
  if (isGenericName(a)) return true;
  if (a === b || a.includes(b) || b.includes(a)) return true;
  const savedTokens = a.split(" ").filter((t) => t.length >= 3);
  if (savedTokens.length === 0) return b.includes(a);
  const stationTokens = new Set(b.split(" "));
  const hits = savedTokens.filter((t) => stationTokens.has(t)).length;
  return hits / savedTokens.length >= 0.6;
};

/** A saved channel matches an EiBi entry when both frequency and name line up. */
export const channelMatchesEntry = (
  channel: { freqKhz: number; name: string },
  entry: EibiEntry,
): boolean => {
  const tolerance = entry.freqKhz >= 30000 ? 100 : 2;
  if (Math.abs(entry.freqKhz - channel.freqKhz) > tolerance) return false;
  return stationNameMatches(channel.name, entry.station);
};

const DAY_CODES = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const;
const MONTHS: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

const weekdayIndex = (code: string): number =>
  DAY_CODES.indexOf(code as (typeof DAY_CODES)[number]);

/** 1 = Monday … 7 = Sunday, matching EiBi digit-day encoding. */
const isoWeekday = (date: Date): number => ((date.getUTCDay() + 6) % 7) + 1;

const inDayRange = (date: Date, from: string, to: string): boolean => {
  const a = weekdayIndex(from);
  const b = weekdayIndex(to);
  if (a < 0 || b < 0) return true;
  const today = (date.getUTCDay() + 6) % 7;
  if (a <= b) return today >= a && today <= b;
  return today >= a || today <= b; // wraps around the week, e.g. We-Mo
};

const nthWeekdayOfMonth = (
  date: Date,
  weekdayMon0: number,
  n: number,
): boolean => {
  const first = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1),
  );
  const firstWeekday = (first.getUTCDay() + 6) % 7;
  const offset = (weekdayMon0 - firstWeekday + 7) % 7;
  const day = 1 + offset + (n - 1) * 7;
  return date.getUTCDate() === day;
};

const lastWeekdayOfMonth = (date: Date, weekdayMon0: number): boolean => {
  const last = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  );
  const lastWeekday = (last.getUTCDay() + 6) % 7;
  const offset = (lastWeekday - weekdayMon0 + 7) % 7;
  return date.getUTCDate() === last.getUTCDate() - offset;
};

const dayTokenActive = (token: string, date: Date): boolean => {
  const t = token.trim();
  if (!t) return true;
  // Digit days, e.g. "135" = Mon,Wed,Fri
  if (/^[1-7]+$/.test(t)) return t.includes(String(isoWeekday(date)));
  // Range, e.g. "Mo-Fr", "We-Mo"
  const range = t.match(/^(Mo|Tu|We|Th|Fr|Sa|Su)-(Mo|Tu|We|Th|Fr|Sa|Su)$/);
  if (range) return inDayRange(date, range[1], range[2]);
  // Concatenated codes, e.g. "SaSu"
  if (/^(Mo|Tu|We|Th|Fr|Sa|Su){2,}$/.test(t)) {
    for (let i = 0; i < t.length; i += 2) {
      if (weekdayIndex(t.slice(i, i + 2)) === (date.getUTCDay() + 6) % 7)
        return true;
    }
    return false;
  }
  if (/^(Mo|Tu|We|Th|Fr|Sa|Su)$/.test(t)) {
    return weekdayIndex(t) === (date.getUTCDay() + 6) % 7;
  }
  // Nth weekday of month, e.g. "1.Sa", "2.Fr"
  const nth = t.match(/^(\d)\.(Mo|Tu|We|Th|Fr|Sa|Su)$/);
  if (nth) return nthWeekdayOfMonth(date, weekdayIndex(nth[2]), Number(nth[1]));
  // Last given weekday of month, e.g. "Last7" (7 = Sunday)
  const last = t.match(/^Last([1-7])$/);
  if (last) return lastWeekdayOfMonth(date, Number(last[1]) - 1);
  // Specific calendar date, e.g. "15Sep"
  const single = t.match(
    /^(\d{1,2})(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/,
  );
  if (single) {
    return (
      date.getUTCDate() === Number(single[1]) &&
      MONTHS[single[2]] === date.getUTCMonth()
    );
  }
  // Unparseable (irr, alt, Haj, MF-15, Ram, tent, test, harm, imod, …): don't hide.
  return true;
};

const daySpecActive = (spec: string, date: Date): boolean => {
  const trimmed = spec.trim();
  if (!trimmed) return true;
  return trimmed.split(",").some((token) => dayTokenActive(token, date));
};

/** DDMM → {day, month} with month 1-12, or null. */
const parseDdmm = (s: string): { day: number; month: number } | null => {
  const m = s
    .replace(/\[.*\]/g, "")
    .trim()
    .match(/^(\d{2})(\d{2})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  if (day < 1 || day > 31 || month < 1 || month > 12) return null;
  return { day, month };
};

const dateKey = (d: { day: number; month: number }): number =>
  d.month * 100 + d.day;

/** True when `now` (local date interpreted as UTC calendar day) lies inside the DDMM range, wrapping year-end if needed. */
const inDateRange = (now: Date, start: string, stop: string): boolean => {
  const a = parseDdmm(start);
  const b = parseDdmm(stop);
  if (!a && !b) return true;
  const today = { day: now.getUTCDate(), month: now.getUTCMonth() + 1 };
  if (a && b) {
    const t = dateKey(today);
    const from = dateKey(a);
    const to = dateKey(b);
    return from <= to ? t >= from && t <= to : t >= from || t <= to;
  }
  if (a) return dateKey(today) >= dateKey(a);
  // only stop bound: active up to and including stop date
  return dateKey(today) <= dateKey(b!);
};

const toMinutes = (hhmm: string): number => {
  if (hhmm === "2400") return 1440;
  return Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(2));
};

export type EibiActivity = "on-air" | "off-air" | "unknown";

/**
 * Whether an entry is transmitting at `now` (defaults to current time, evaluated in UTC).
 * Persistence code 8 (inactive entry) always reports off-air; unparseable day specs are
 * treated as on-air so unusual-but-real entries are never silently hidden.
 */
export const eibiActivityAt = (
  entry: EibiEntry,
  now: Date = new Date(),
): EibiActivity => {
  if (entry.persistence === 8) return "off-air";
  const minutesNow = now.getUTCHours() * 60 + now.getUTCMinutes();
  const start = toMinutes(entry.start);
  const stop = toMinutes(entry.stop);
  const inTime =
    start === stop
      ? true
      : start < stop
        ? minutesNow >= start && minutesNow < stop
        : minutesNow >= start || minutesNow < stop;
  if (!inTime) return "off-air";
  if (!inDateRange(now, entry.startDate, entry.stopDate)) return "off-air";
  if (!daySpecActive(entry.days, now)) return "off-air";
  return "on-air";
};

export const isEibiActiveAt = (
  entry: EibiEntry,
  now: Date = new Date(),
): boolean => eibiActivityAt(entry, now) === "on-air";

/** Lowercase haystack for searching. */
export const eibiHaystack = (entry: EibiEntry): string => {
  const mhz = entry.freqKhz >= 1000 ? (entry.freqKhz / 1000).toFixed(3) : "";
  return `${entry.station} ${entry.itu} ${entry.lang} ${entry.target} ${entry.freqKhz} ${mhz} ${entry.days} ${entry.site} ${entry.via} ${entry.modeHint}`.toLowerCase();
};
