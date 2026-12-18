import { useEffect, useState } from "react";
import { EIBI_SEARCH_EVENT } from "../eibi/store";
import { EibiBrowser } from "./EibiBrowser";
import { ReceiverSettings } from "./ReceiverSettings";
import { SavedChannels } from "./SavedChannels";
import { SettingsPanel } from "./SettingsPanel";
import { focusClass } from "./controlStyles";

type TabId = "channels" | "eibi" | "receiver" | "settings";

const tabs: { id: TabId; label: string; icon: string }[] = [
  { id: "channels", label: "Channels", icon: "fa-bookmark" },
  { id: "eibi", label: "EiBi", icon: "fa-tower-broadcast" },
  { id: "receiver", label: "Receiver", icon: "fa-sliders" },
  { id: "settings", label: "Settings", icon: "fa-gear" },
];

export function SidePanel() {
  const [tab, setTab] = useState<TabId>("channels");

  useEffect(() => {
    const onSearch = () => setTab("eibi");
    window.addEventListener(EIBI_SEARCH_EVENT, onSearch);
    return () => window.removeEventListener(EIBI_SEARCH_EVENT, onSearch);
  }, []);

  return (
    <section className="rounded-2xl border border-line bg-panel shadow-sm">
      <div
        className="flex gap-1 overflow-x-auto border-b border-line p-1.5"
        role="tablist"
        aria-label="Radio panels"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium whitespace-nowrap motion-safe:transition-colors ${focusClass} ${
              tab === item.id
                ? "bg-ink text-panel"
                : "text-muted hover:bg-panel-soft hover:text-ink"
            }`}
            onClick={() => setTab(item.id)}
          >
            <i className={`fa-solid ${item.icon}`} aria-hidden="true" />
            {item.label}
          </button>
        ))}
      </div>

      {(["channels", "eibi", "receiver", "settings"] as const).map((id) => (
        <div
          key={id}
          className="p-4"
          role="tabpanel"
          id={`panel-${id}`}
          aria-labelledby={`tab-${id}`}
          hidden={tab !== id}
        >
          {id === "channels" && <SavedChannels />}
          {id === "eibi" && <EibiBrowser />}
          {id === "receiver" && <ReceiverSettings />}
          {id === "settings" && <SettingsPanel />}
        </div>
      ))}
    </section>
  );
}
