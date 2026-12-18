import { describe, expect, test } from "bun:test";
import {
  formatEibiFrequency,
  formatEibiTime,
  parseScheduleCsv,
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
