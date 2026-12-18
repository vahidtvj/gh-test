import { describe, expect, test } from "bun:test";
import {
  channelMatchesEntry,
  eibiActivityAt,
  formatEibiFrequency,
  formatEibiTime,
  formatEibiTimeLocal,
  parseScheduleCsv,
  stationNameMatches,
} from "../src/eibi/parse";

const sample = `kHz:75;Time(UTC):93;Days:59;ITU:49;Station:201;Lng:49;Target:62;Remarks:135;P:35;Start:60;Stop:60;
16.3;0000-2400;;IND;VTX1 Indian Navy;;SAs;v;1;;
18.1;0000-2400;;RUS;RDL Russian Navy;-CW;RUS;xx;1;;
25700;0600-0700;Mo,Fr;G;BBC World Service;E;WEu;1;0103;3004
11830;0000-0030;;USA;Voice of America;TB;FE;/PHL-t;1;;
5010;0000-0030;;CZE;Radio Prague;S;Car;/USA-o;1;;
`;

describe("EiBi schedule parser", () => {
  test("parses csv rows and skips the width header", () => {
    const entries = parseScheduleCsv(sample);
    expect(entries).toHaveLength(5);
    expect(entries[0]).toMatchObject({
      freqKhz: 16.3,
      start: "0000",
      stop: "2400",
      station: "VTX1 Indian Navy",
      itu: "IND",
      target: "SAs",
      site: "v",
      lang: "",
    });
  });

  test("treats a dashed language column as a mode hint", () => {
    const entry = parseScheduleCsv(sample)[1];
    expect(entry.modeHint).toBe("CW");
    expect(entry.lang).toBe("");
  });

  test("keeps days, language and target columns", () => {
    const entry = parseScheduleCsv(sample)[2];
    expect(entry).toMatchObject({
      freqKhz: 25700,
      days: "Mo,Fr",
      lang: "E",
      target: "WEu",
    });
  });

  test("reads relay paths from the remarks column", () => {
    const entries = parseScheduleCsv(sample);
    expect(entries[3]).toMatchObject({
      station: "Voice of America",
      via: "PHL-t",
      site: "",
    });
    expect(entries[4]).toMatchObject({
      station: "Radio Prague",
      via: "USA-o",
    });
  });
});

describe("EiBi activity", () => {
  const at = (iso: string) => new Date(iso);
  const base = {
    id: "t",
    freqKhz: 6000,
    start: "0600",
    stop: "0700",
    days: "",
    itu: "G",
    station: "Test",
    lang: "E",
    target: "Eu",
    via: "",
    site: "",
    modeHint: "",
    power: "1",
    persistence: 1,
    startDate: "",
    stopDate: "",
  };
  const entry = (over: Partial<typeof base>) => ({ ...base, ...over });

  test("on-air when inside the UTC window", () => {
    expect(eibiActivityAt(entry({}), at("2026-06-15T06:30:00Z"))).toBe(
      "on-air",
    );
    expect(eibiActivityAt(entry({}), at("2026-06-15T07:00:00Z"))).toBe(
      "off-air",
    );
    expect(eibiActivityAt(entry({}), at("2026-06-15T05:59:00Z"))).toBe(
      "off-air",
    );
  });

  test("overnight windows wrap past midnight", () => {
    const night = entry({ start: "2330", stop: "0130" });
    expect(eibiActivityAt(night, at("2026-06-15T23:45:00Z"))).toBe("on-air");
    expect(eibiActivityAt(night, at("2026-06-15T00:30:00Z"))).toBe("on-air");
    expect(eibiActivityAt(night, at("2026-06-15T12:00:00Z"))).toBe("off-air");
  });

  test("weekday ranges and lists are respected (UTC)", () => {
    // 2026-06-15 is a Monday
    const mon = at("2026-06-15T06:30:00Z");
    expect(eibiActivityAt(entry({ days: "Mo-Fr" }), mon)).toBe("on-air");
    expect(eibiActivityAt(entry({ days: "Sa,Su" }), mon)).toBe("off-air");
    expect(eibiActivityAt(entry({ days: "135" }), mon)).toBe("on-air"); // Mon=1
    expect(eibiActivityAt(entry({ days: "246" }), mon)).toBe("off-air");
  });

  test("wrapping weekday ranges like We-Mo include Monday", () => {
    const mon = at("2026-06-15T06:30:00Z"); // Monday
    const tue = at("2026-06-16T06:30:00Z"); // Tuesday
    expect(eibiActivityAt(entry({ days: "We-Mo" }), mon)).toBe("on-air");
    expect(eibiActivityAt(entry({ days: "We-Mo" }), tue)).toBe("off-air");
  });

  test("persistence 8 is always off-air", () => {
    expect(
      eibiActivityAt(entry({ persistence: 8 }), at("2026-06-15T06:30:00Z")),
    ).toBe("off-air");
  });

  test("DDMM date ranges are enforced, wrapping year-end", () => {
    const inRange = entry({ startDate: "2510", stopDate: "3103" });
    expect(eibiActivityAt(inRange, at("2026-11-15T06:30:00Z"))).toBe("on-air");
    expect(eibiActivityAt(inRange, at("2026-02-10T06:30:00Z"))).toBe("on-air");
    expect(eibiActivityAt(inRange, at("2026-06-15T06:30:00Z"))).toBe("off-air");
  });

  test("single calendar date in days field", () => {
    expect(
      eibiActivityAt(entry({ days: "15Jun" }), at("2026-06-15T06:30:00Z")),
    ).toBe("on-air");
    expect(
      eibiActivityAt(entry({ days: "15Jun" }), at("2026-06-16T06:30:00Z")),
    ).toBe("off-air");
  });

  test("unparseable day specs are treated as on-air", () => {
    expect(
      eibiActivityAt(entry({ days: "irr" }), at("2026-06-15T06:30:00Z")),
    ).toBe("on-air");
  });
});

describe("saved-channel matching", () => {
  const entry = (station: string, freqKhz = 11820) => ({
    id: "m",
    freqKhz,
    start: "0000",
    stop: "2400",
    days: "",
    itu: "G",
    station,
    lang: "E",
    target: "Eu",
    via: "",
    site: "",
    modeHint: "",
    power: "1",
    persistence: 1,
    startDate: "",
    stopDate: "",
  });

  test("matches on frequency plus station name", () => {
    expect(
      channelMatchesEntry(
        { freqKhz: 11820, name: "BBC World Service" },
        entry("BBC World Service"),
      ),
    ).toBe(true);
    expect(
      channelMatchesEntry(
        { freqKhz: 11820, name: "BBC" },
        entry("BBC World Service"),
      ),
    ).toBe(true);
  });

  test("rejects same frequency with an unrelated station", () => {
    expect(
      channelMatchesEntry(
        { freqKhz: 11820, name: "Radio Moscow" },
        entry("BBC World Service"),
      ),
    ).toBe(false);
  });

  test("auto-generated frequency names match on frequency alone", () => {
    expect(
      channelMatchesEntry(
        { freqKhz: 11820, name: "11820 kHz" },
        entry("Anything"),
      ),
    ).toBe(true);
    expect(
      channelMatchesEntry(
        { freqKhz: 8850, name: "FM 88.50" },
        { ...entry("Anything"), freqKhz: 8850 },
      ),
    ).toBe(true);
  });

  test("frequency outside tolerance never matches", () => {
    expect(
      channelMatchesEntry(
        { freqKhz: 11830, name: "BBC World Service" },
        entry("BBC World Service"),
      ),
    ).toBe(false);
  });

  test("stationNameMatches is accent- and case-insensitive", () => {
    expect(
      stationNameMatches("Radio Exterior", "Radio Exterior de España"),
    ).toBe(true);
  });
});

describe("EiBi formatting", () => {
  test("formats frequencies by range", () => {
    expect(formatEibiFrequency(5050)).toBe("5050 kHz");
    expect(formatEibiFrequency(19.58)).toBe("19.58 kHz");
    expect(formatEibiFrequency(98800)).toBe("98.80 MHz");
  });

  test("formats UTC times", () => {
    expect(formatEibiTime({ start: "0000", stop: "2400" })).toBe("00:00-24:00");
    expect(formatEibiTime({ start: "0600", stop: "0700" })).toBe("06:00-07:00");
  });
});
