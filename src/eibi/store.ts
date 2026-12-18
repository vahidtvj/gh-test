import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { parseScheduleCsv, type EibiEntry } from "./parse";

export const SCHEDULE_URL = "https://www.eibispace.de/dx/sked-b26.csv";
const FALLBACK_URL = "http://www.eibispace.de/dx/sked-b26.csv";
const DEV_PROXY_URL = "/eibi/sked-b26.csv";

/** Dispatched on window to jump to the EiBi tab with a preset query. */
export const EIBI_SEARCH_EVENT = "pocketweb:eibi-search";
export const eibiSearch = (query: string) => {
  window.dispatchEvent(new CustomEvent(EIBI_SEARCH_EVENT, { detail: query }));
};

export type EibiSource = "live" | "snapshot";

interface EibiState {
  /** Raw schedule text as served by EiBi. */
  text: string | null;
  /** Epoch ms of the last successful load (live fetch or snapshot seed). */
  fetchedAt: number | null;
  source: EibiSource | null;
  status: "idle" | "loading" | "error";
  error: string | null;
  refresh: () => Promise<void>;
  seedFromBundle: () => Promise<void>;
  clear: () => void;
}

const fetchText = async (url: string): Promise<string> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  const buffer = await response.arrayBuffer();
  // EiBi publishes its schedule as windows-1252.
  return new TextDecoder("windows-1252").decode(buffer);
};

export const useEibiStore = create<EibiState>()(
  persist(
    (set, get) => ({
      text: null,
      fetchedAt: null,
      source: null,
      status: "idle",
      error: null,

      refresh: async () => {
        set({ status: "loading", error: null });
        try {
          let text: string;
          if (import.meta.env.DEV) {
            // The dev proxy fetches EiBi server-side and ignores its expired
            // certificate, so the browser never makes a cross-origin request.
            try {
              text = await fetchText(DEV_PROXY_URL);
            } catch {
              text = await fetchText(SCHEDULE_URL);
            }
          } else {
            try {
              text = await fetchText(SCHEDULE_URL);
            } catch {
              // Plain HTTP works when the page itself is served over HTTP.
              text = await fetchText(FALLBACK_URL);
            }
          }
          set({
            text,
            fetchedAt: Date.now(),
            source: "live",
            status: "idle",
            error: null,
          });
        } catch (error) {
          const reason =
            error instanceof Error ? error.message : "Fetch failed";
          set({
            status: "error",
            error: import.meta.env.DEV
              ? `${reason}. The local EiBi proxy could not be reached.`
              : `${reason}. If eibispace.de shows an expired certificate, open ${SCHEDULE_URL} once in a new tab, accept the warning, then retry.`,
          });
        }
      },

      seedFromBundle: async () => {
        if (get().text) return;
        set({ status: "loading", error: null });
        try {
          const schedule = await import("virtual:eibi/sked");
          set({
            text: schedule.default,
            fetchedAt: null,
            source: "snapshot",
            status: "idle",
            error: null,
          });
        } catch (error) {
          set({
            status: "error",
            error:
              error instanceof Error
                ? error.message
                : "Failed to load built-in snapshot",
          });
        }
      },

      clear: () =>
        set({
          text: null,
          fetchedAt: null,
          source: null,
          status: "idle",
          error: null,
        }),
    }),
    {
      name: "pocket-radio-eibi",
      version: 2,
      partialize: (state) => ({
        text: state.text,
        fetchedAt: state.fetchedAt,
        source: state.source,
      }),
      migrate: (persisted, version) => {
        if (version < 2) {
          return { text: null, fetchedAt: null, source: null };
        }
        return persisted;
      },
    },
  ),
);

interface EntriesCache {
  text: string | null;
  entries: EibiEntry[];
}
let cache: EntriesCache | null = null;

const buildEntries = (text: string | null): EibiEntry[] => {
  if (cache && cache.text === text) return cache.entries;
  const entries = text ? parseScheduleCsv(text) : [];
  cache = { text, entries };
  return entries;
};

/** All parsed EiBi entries; re-parsed only when the raw text changes. */
export const useEibiEntries = (): EibiEntry[] => {
  const text = useEibiStore((s) => s.text);
  return useMemo(() => buildEntries(text), [text]);
};

/** Seed once from the bundled snapshot when nothing is cached yet. */
export const useEibiBootstrap = () => {
  const text = useEibiStore((s) => s.text);
  const seedFromBundle = useEibiStore((s) => s.seedFromBundle);
  useEffect(() => {
    if (!text) void seedFromBundle();
  }, [text, seedFromBundle]);
};

/** Tolerance (kHz) when matching a saved channel frequency against EiBi entries. */
export const matchTolerance = (freqKhz: number) => (freqKhz >= 30000 ? 100 : 2);

export const findEibiMatches = (
  entries: readonly EibiEntry[],
  freqKhz: number,
): EibiEntry[] => {
  const tolerance = matchTolerance(freqKhz);
  return entries.filter(
    (entry) => Math.abs(entry.freqKhz - freqKhz) <= tolerance,
  );
};
