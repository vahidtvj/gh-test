import { describe, expect, test } from "bun:test";
import {
  formatChannelFrequency,
  parseChannelsJson,
  serializeChannels,
  suggestChannelName,
} from "../src/channels";

const valid = { name: "Jazz 90.5", band: 0, freqKhz: 90500, mode: 0, step: 100 };

describe("channel import validation", () => {
  test("round-trips a valid export, assigning fresh ids", () => {
    const exported = serializeChannels([{ ...valid, id: "original-id" }]);
    const parsed = parseChannelsJson(exported);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].name).toBe("Jazz 90.5");
    expect(parsed[0].id).not.toBe("original-id");
    expect(parsed[0].id).toBeTruthy();
  });

  test("accepts a bare array", () => {
    expect(parseChannelsJson(JSON.stringify([valid]))).toHaveLength(1);
  });

  test("rejects out-of-band frequency", () => {
    expect(() => parseChannelsJson(JSON.stringify([{ ...valid, freqKhz: 999 }]))).toThrow(/frequency/);
  });

  test("rejects invalid step for band", () => {
    expect(() => parseChannelsJson(JSON.stringify([{ ...valid, step: 7 }]))).toThrow(/step/);
  });

  test("rejects missing name", () => {
    expect(() => parseChannelsJson(JSON.stringify([{ ...valid, name: "  " }]))).toThrow(/name/);
  });

  test("rejects non-JSON", () => {
    expect(() => parseChannelsJson("not json")).toThrow(/JSON/);
  });
});

describe("helpers", () => {
  test("suggests RDS PS when present, else frequency label", () => {
    expect(suggestChannelName("RADIO 1", 98700)).toBe("RADIO 1");
    expect(suggestChannelName("-", 98700)).toBe("FM 98.70");
    expect(suggestChannelName("", 7000)).toBe("7000 kHz");
  });

  test("formats frequencies by band", () => {
    expect(formatChannelFrequency({ band: 0, freqKhz: 98800 })).toBe("98.80 MHz");
    expect(formatChannelFrequency({ band: 27, freqKhz: 7150 })).toBe("7150 kHz");
  });
});
