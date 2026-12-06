export interface LegendItem {
  label: string;
  /** Any CSS background — a colour, or a gradient for shaded series. */
  color: string;
  /** "line" draws a line swatch (line series in combo charts). */
  kind?: "box" | "line";
  /** Optional value shown after the label, e.g. "20,9%". */
  value?: string;
}

/**
 * The one legend every chart renders, so no chart ships without one.
 * Cartesian charts put it above the plot; donuts put it below, centred.
 */
export function ChartLegend({
  items,
  placement = "top",
}: {
  items: LegendItem[];
  placement?: "top" | "bottom";
}) {
  if (items.length === 0) return null;
  return (
    <div className={`leg${placement === "bottom" ? " leg--bottom" : ""}`}>
      {items.map((item) => (
        <div className="li" key={item.label}>
          {item.kind === "line" ? (
            <span className="lsp" style={{ borderTopColor: item.color }} />
          ) : (
            <span className="ls" style={{ background: item.color }} />
          )}
          {item.label}
          {item.value !== undefined && <b className="li-v">{item.value}</b>}
        </div>
      ))}
    </div>
  );
}
