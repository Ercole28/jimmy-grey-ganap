import type { ViewId } from "../lib/types";

const TABS: { id: ViewId; label: string }[] = [
  { id: "ARUS", label: "Arus" },
  { id: "KINERJA", label: "Kinerja" },
  { id: "UTILISASI", label: "Utilisasi" },
  { id: "PRODUKSI", label: "Produksi" },
];

interface TabNavProps {
  active: ViewId;
  onChange: (tab: ViewId) => void;
  /** Label of the year-over-year view; omitted when no earlier year is configured. */
  yoyLabel?: string;
}

export function TabNav({ active, onChange, yoyLabel }: TabNavProps) {
  const tabs = yoyLabel
    ? [...TABS, { id: "YOY" as const, label: yoyLabel }]
    : TABS;
  return (
    <nav className="tab-nav">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`tab-nav__item${tab.id === active ? " tab-nav__item--active" : ""}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
