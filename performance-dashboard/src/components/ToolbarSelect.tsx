interface ToolbarSelectProps<T extends string | number> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  ariaLabel: string;
}

/** The toolbar's pill dropdown (calendar icon + chevron), shared by month, year and comparison-year selectors. */
export function ToolbarSelect<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel,
}: ToolbarSelectProps<T>) {
  return (
    <div className="toolbar__select-wrap">
      <svg
        className="toolbar__select-icon"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="3"
          y="5"
          width="18"
          height="16"
          rx="3"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path d="M3 10h18" stroke="currentColor" strokeWidth="2" />
        <path
          d="M8 3v4M16 3v4"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <select
        className="toolbar__select"
        value={value}
        onChange={(e) => {
          const picked = options.find(
            (o) => String(o.value) === e.target.value,
          );
          if (picked) onChange(picked.value);
        }}
        aria-label={ariaLabel}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <svg
        className="toolbar__select-chevron"
        width="11"
        height="11"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M6 9l6 6 6-6"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
