import { Fragment } from "react";
import { MONTH_NAMES_SHORT } from "../lib/months";
import { formatValue } from "../lib/months";
import { nodeKey } from "../lib/tree";
import type { SheetNode } from "../lib/types";

/** A note pinned to one row (matched by code + unit) of the detail table. */
export interface TreeNote {
  code: string;
  unit: string;
  title: string;
  text: string;
}

interface HierarchyTreeProps {
  roots: SheetNode[];
  expanded: Set<string>;
  onToggle: (key: string) => void;
  notes?: TreeNote[];
}

const noteFor = (node: SheetNode, notes: TreeNote[]) =>
  notes.findIndex((n) => n.code === node.code && n.unit === node.unit);

/** True when a collapsed branch hides a noted row, so its header can carry the mark. */
const hidesNote = (node: SheetNode, notes: TreeNote[]): boolean =>
  node.children.some((c) => noteFor(c, notes) >= 0 || hidesNote(c, notes));

const mark = (i: number) => "*".repeat(i + 1);

// Highlight only true grand-total rows ("Jumlah kunjungan kapal"), not the
// per-branch subtotals feeding into them ("Jumlah kunjungan kapal di DERMAGA
// UMUM") — otherwise nearly every row at the default collapse depth ends up
// highlighted, since those subtotals are what's visible before drilling in.
const GRAND_TOTAL_RE = /^Jumlah\b(?!.*\bdi\b)/i;

function TreeRows({
  nodes,
  path,
  depth,
  expanded,
  onToggle,
  notes,
}: {
  nodes: SheetNode[];
  path: number[];
  depth: number;
  expanded: Set<string>;
  onToggle: (key: string) => void;
  notes: TreeNote[];
}) {
  return (
    <>
      {nodes.map((node, i) => {
        const childPath = [...path, i];
        const key = nodeKey(childPath);
        const isLeaf = node.unit !== undefined;
        const hasChildren = node.children.length > 0;
        const isExpanded = expanded.has(key);
        const noteIdx = isLeaf ? noteFor(node, notes) : -1;
        const rowClass =
          noteIdx >= 0
            ? "hl"
            : !isLeaf
              ? "tt"
              : GRAND_TOTAL_RE.test(node.label)
                ? "hl"
                : undefined;
        const noteMark =
          noteIdx >= 0 ? (
            <sup className="tree-note-mark">{mark(noteIdx)}</sup>
          ) : hasChildren && !isExpanded && hidesNote(node, notes) ? (
            <sup className="tree-note-mark">*</sup>
          ) : null;

        return (
          <Fragment key={key}>
            <tr className={rowClass}>
              <td
                className="tree-cell"
                style={{ paddingLeft: 12 + depth * 18 }}
              >
                {hasChildren ? (
                  <button
                    type="button"
                    className="tree-cell__toggle"
                    onClick={() => onToggle(key)}
                  >
                    <span className="tree-cell__caret">
                      {isExpanded ? "▾" : "▸"}
                    </span>
                    {node.label}
                    {noteMark}
                  </button>
                ) : (
                  <>
                    {node.label}
                    {noteMark}
                  </>
                )}
              </td>
              <td className="tree-cell__unit">{node.unit ?? ""}</td>
              {isLeaf
                ? node.months.map((v, mi) => <td key={mi}>{formatValue(v)}</td>)
                : MONTH_NAMES_SHORT.map((_, mi) => <td key={mi} />)}
              <td>{isLeaf ? formatValue(node.total) : ""}</td>
            </tr>
            {hasChildren && isExpanded && (
              <TreeRows
                nodes={node.children}
                path={childPath}
                depth={depth + 1}
                expanded={expanded}
                onToggle={onToggle}
                notes={notes}
              />
            )}
          </Fragment>
        );
      })}
    </>
  );
}

export function HierarchyTree({
  roots,
  expanded,
  onToggle,
  notes = [],
}: HierarchyTreeProps) {
  return (
    <>
      <table className="t">
        <thead>
          <tr>
            <th>Uraian</th>
            <th>Satuan</th>
            {MONTH_NAMES_SHORT.map((m) => (
              <th key={m}>{m}</th>
            ))}
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          <TreeRows
            nodes={roots}
            path={[]}
            depth={0}
            expanded={expanded}
            onToggle={onToggle}
            notes={notes}
          />
        </tbody>
      </table>
      {notes.map((n, i) => (
        <div className="nb tree-note" key={`${n.code}-${n.unit}`}>
          <p className="nb-t">
            {mark(i)} {n.title}
          </p>
          <p className="nb-b">{n.text}</p>
        </div>
      ))}
    </>
  );
}
