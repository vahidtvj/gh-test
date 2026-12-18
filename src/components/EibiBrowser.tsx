import { useCallback, useEffect, useMemo, useState } from "react";
import { BANDS, bandForFrequency } from "../bands";
import { radio } from "../ble/controller";
import {
  eibiHaystack,
  formatEibiFrequency,
  formatEibiTime,
  type EibiEntry,
} from "../eibi/parse";
import {
  EIBI_SEARCH_EVENT,
  matchTolerance,
  useEibiBootstrap,
  useEibiEntries,
  useEibiStore,
} from "../eibi/store";
import { useAppStore } from "../stores/app";
import { useRadioStore } from "../stores/radio";
import { buttonClass, focusClass } from "./controlStyles";

const MAX_RESULTS = 150;

const pillClass =
  "inline-flex items-center rounded-md bg-panel-soft px-1.5 py-0.5 text-[0.65rem] font-medium tracking-wide text-muted uppercase";

/** The receiver cannot tune below 150 kHz or between 30 MHz and 64 MHz. */
const isTunable = (freqKhz: number) =>
  (freqKhz >= 150 && freqKhz <= 30000) ||
  (freqKhz >= 64000 && freqKhz <= 108000);

export function EibiBrowser() {
  useEibiBootstrap();
  const entries = useEibiEntries();
  const channels = useAppStore((state) => state.channels);
  const setChannels = useAppStore((state) => state.setChannels);
  const connection = useRadioStore((state) => state.connection);
  const fetchedAt = useEibiStore((state) => state.fetchedAt);
  const source = useEibiStore((state) => state.source);
  const status = useEibiStore((state) => state.status);
  const error = useEibiStore((state) => state.error);
  const refresh = useEibiStore((state) => state.refresh);

  const [query, setQuery] = useState("");
  const [matchOnly, setMatchOnly] = useState(false);
  const [message, setMessage] = useState("");
  const connected = connection === "connected" || connection === "demo";

  useEffect(() => {
    const onSearch = (event: Event) => {
      setQuery(String((event as CustomEvent<string>).detail ?? ""));
      setMatchOnly(false);
    };
    window.addEventListener(EIBI_SEARCH_EVENT, onSearch);
    return () => window.removeEventListener(EIBI_SEARCH_EVENT, onSearch);
  }, []);

  useEffect(() => {
    if (!message) return undefined;
    const timer = window.setTimeout(() => setMessage(""), 4000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const haystacks = useMemo(() => entries.map(eibiHaystack), [entries]);

  const matchesSaved = useCallback(
    (freqKhz: number) =>
      channels.some(
        (channel) =>
          Math.abs(channel.freqKhz - freqKhz) <= matchTolerance(freqKhz),
      ),
    [channels],
  );

  const savedMatchCount = useMemo(
    () =>
      channels.filter((channel) =>
        entries.some(
          (entry) =>
            Math.abs(entry.freqKhz - channel.freqKhz) <=
            matchTolerance(channel.freqKhz),
        ),
      ).length,
    [channels, entries],
  );

  const { results, total } = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const found: EibiEntry[] = [];
    let count = 0;
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (matchOnly && !matchesSaved(entry.freqKhz)) continue;
      if (
        tokens.length &&
        !tokens.every((token) => haystacks[i].includes(token))
      )
        continue;
      count += 1;
      if (found.length < MAX_RESULTS) found.push(entry);
    }
    return { results: found, total: count };
  }, [entries, haystacks, query, matchOnly, matchesSaved]);

  const channelFor = useCallback((entry: EibiEntry) => {
    const freqKhz = Math.round(entry.freqKhz);
    const band = bandForFrequency(freqKhz);
    return {
      id: entry.id,
      name: (entry.station.trim() || formatEibiFrequency(freqKhz)).slice(0, 80),
      band,
      freqKhz,
      mode: (freqKhz >= 64000 ? 0 : 1) as 0 | 1,
      step: BANDS[band].defaultStep,
    };
  }, []);

  const tuneEntry = (entry: EibiEntry) => {
    if (!connected) return;
    radio.tuneSaved(channelFor(entry));
  };

  const addEntry = (entry: EibiEntry) => {
    const channel = channelFor(entry);
    if (!isTunable(channel.freqKhz)) return;
    setChannels([channel, ...channels]);
    setMessage(`Added “${channel.name}” to your channels`);
  };

  const loading = status === "loading";
  const hasData = entries.length > 0;

  return (
    <section aria-labelledby="eibi-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="eibi-heading"
          className="text-xs font-semibold tracking-wider text-muted uppercase"
        >
          <i className="fa-solid fa-tower-broadcast mr-2" aria-hidden="true" />
          EiBi schedule
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted">
            {hasData ? `${entries.length.toLocaleString()} entries` : "No data"}
          </span>
          <button
            type="button"
            className={`${buttonClass} size-11 px-0`}
            aria-label="Refresh from eibispace.de"
            title="Refresh from eibispace.de"
            disabled={loading}
            onClick={() => void refresh()}
          >
            <i
              className={`fa-solid fa-rotate ${loading ? "fa-spin" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <p className="text-xs text-muted">
        {fetchedAt
          ? `Updated ${new Date(fetchedAt).toLocaleDateString()}`
          : source === "snapshot"
            ? "Built-in snapshot (Dec 2026) — refresh for the live schedule"
            : "Schedule not downloaded yet"}
      </p>

      {error && (
        <p className="rounded-lg border border-red-700/30 bg-red-50 px-3 py-2 text-xs text-red-800 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      )}

      <div className="relative">
        <i
          className="fa-solid fa-magnifying-glass pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          className={`h-11 w-full rounded-lg border border-line bg-panel-soft pr-3 pl-9 text-sm ${focusClass}`}
          placeholder="Station, country, frequency or language"
          aria-label="Search EiBi schedule"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={`${buttonClass} min-h-9 px-3 py-1 text-xs ${matchOnly ? "border-ink bg-ink text-panel" : ""}`}
          aria-pressed={matchOnly}
          disabled={channels.length === 0}
          title={
            channels.length === 0
              ? "Save a channel first to compare it with the schedule"
              : "Show only schedule entries matching your saved channels"
          }
          onClick={() => setMatchOnly((value) => !value)}
        >
          <i
            className="fa-solid fa-magnifying-glass-chart"
            aria-hidden="true"
          />
          Compare ({savedMatchCount}/{channels.length})
        </button>
        <span className="text-xs text-muted">
          Click a row to tune, + to save it
        </span>
      </div>

      {message && (
        <p className="text-xs text-green-700 dark:text-green-300" role="status">
          {message}
        </p>
      )}

      {!hasData ? (
        <p className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-sm text-muted">
          {loading
            ? "Loading schedule…"
            : "No schedule data yet. Use refresh to download it from eibispace.de."}
        </p>
      ) : total === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-sm text-muted">
          {matchOnly && channels.length === 0
            ? "Save a channel to compare it with the schedule."
            : `No schedule entries match “${query.trim()}”.`}
        </p>
      ) : (
        <>
          <p className="text-xs text-muted">
            Showing {results.length.toLocaleString()} of{" "}
            {total.toLocaleString()} matches
            {total > results.length ? " — refine the search to see more" : ""}
          </p>
          <ul className="divide-y divide-line">
            {results.map((entry) => {
              const freqKhz = Math.round(entry.freqKhz);
              const saved = matchesSaved(entry.freqKhz);
              const tunable = isTunable(freqKhz);
              return (
                <li key={entry.id} className="flex items-start gap-3 py-2">
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-start gap-3 rounded-lg px-1 py-1 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-60"
                    disabled={!connected || !tunable}
                    title={
                      tunable
                        ? `Tune to ${formatEibiFrequency(entry.freqKhz)}`
                        : "Outside the tunable range of this receiver"
                    }
                    onClick={() => tuneEntry(entry)}
                  >
                    <span className="w-20 shrink-0">
                      <span className="block text-sm font-semibold tabular-nums">
                        {formatEibiFrequency(entry.freqKhz)}
                      </span>
                      <span className="mt-0.5 block text-[0.65rem] text-muted">
                        {entry.modeHint ||
                          (entry.freqKhz >= 64000 ? "FM" : "AM")}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">
                          {entry.station}
                        </span>
                        {saved && (
                          <span
                            className="inline-flex shrink-0 items-center gap-1 text-[0.65rem] font-medium text-green-700 dark:text-green-300"
                            title="Matches a saved channel"
                          >
                            <i
                              className="fa-solid fa-check"
                              aria-hidden="true"
                            />
                            saved
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-muted">
                        <span className="tabular-nums">
                          {formatEibiTime(entry)} UTC
                        </span>
                        {entry.days && (
                          <span className={pillClass}>{entry.days}</span>
                        )}
                        {entry.itu && (
                          <span className={pillClass}>{entry.itu}</span>
                        )}
                        {entry.lang && (
                          <span className={pillClass}>{entry.lang}</span>
                        )}
                        {entry.target && (
                          <span className={pillClass}>{entry.target}</span>
                        )}
                        {entry.via && (
                          <span className={pillClass}>via {entry.via}</span>
                        )}
                        {entry.site && (
                          <span className={pillClass}>{entry.site}</span>
                        )}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`${buttonClass} size-11 shrink-0 px-0`}
                    aria-label={`Add ${entry.station} at ${formatEibiFrequency(entry.freqKhz)} to saved channels`}
                    title={
                      tunable
                        ? "Add to your channels"
                        : "Outside the tunable range of this receiver"
                    }
                    disabled={!tunable}
                    onClick={() => addEntry(entry)}
                  >
                    <i className="fa-solid fa-plus" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
