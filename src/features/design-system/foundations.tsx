import type { ReactNode } from "react";
import { StatusGlyph, type StatusShape } from "@/components/security/status";
import { Panel } from "@/components/ui/panel";

const SHAPES: { shape: StatusShape; colour: string; name: string; meaning: string }[] = [
  { shape: "waiting", colour: "text-warn", name: "Waiting", meaning: "Needs a person to decide or to set something up." },
  { shape: "open", colour: "text-accent", name: "Asked", meaning: "Observed or requested. Nothing is confirmed." },
  { shape: "underway", colour: "text-accent", name: "Under way", meaning: "Someone or something is working on it." },
  { shape: "done", colour: "text-ok", name: "Confirmed", meaning: "The application or provider reported success." },
  { shape: "failed", colour: "text-crit", name: "Failed", meaning: "Confirmed not to have worked. The target is unchanged." },
  { shape: "over", colour: "text-muted", name: "Over", meaning: "Expired, undone or declined. It no longer applies." },
];

const COLOURS: [group: string, tokens: [name: string, use: string][]][] = [
  [
    "Surfaces",
    [
      ["canvas", "Page background"],
      ["surface", "Panels"],
      ["sunken", "Table headings, insets"],
      ["field", "Form fields"],
      ["raised", "Menus, buttons"],
    ],
  ],
  [
    "Text and lines",
    [
      ["ink", "Main text"],
      ["secondary", "Supporting text"],
      ["muted", "Labels, captions"],
      ["line-strong", "Field borders"],
    ],
  ],
  [
    "Meaning",
    [
      ["accent", "Selection, links, requested"],
      ["ok", "Confirmed"],
      ["warn", "Needs attention"],
      ["high", "High severity"],
      ["crit", "Critical, failed"],
      ["analytic", "Demonstration marks"],
    ],
  ],
  [
    "Chart series",
    [
      ["series-1", "Authentication failures"],
      ["series-2", "Authorization denials"],
      ["series-3", "Suspicious requests"],
      ["series-4", "Confirmed responses"],
    ],
  ],
];

const TEXT_STYLES: [name: string, sample: ReactNode][] = [
  ["Page title", <span key="s" className="text-page">Security Overview</span>],
  ["Section heading", <span key="s" className="text-section">Detection details</span>],
  ["Panel heading", <span key="s" className="text-panel">Recent activity</span>],
  ["Metric value", <span key="s" className="text-metric">1,284</span>],
  ["Description", <span key="s" className="text-body text-secondary">Review connected application sessions.</span>],
  ["Table data", <span key="s" className="text-data">Repeated failed sign-ins</span>],
  ["Label", <span key="s" className="text-label text-secondary">First detected</span>],
  ["Technical value", <span key="s" className="font-mono text-data">203.0.113.24 · ses_gf_9d21c4 · 14:22:07</span>],
];

export function Foundations() {
  return (
    <>
      <Panel
        level={3}
        title="Hollow is asked, solid is confirmed"
        description="An action that was only requested can never look like one that worked."
      >
        <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
          {SHAPES.map(({ shape, colour, name, meaning }) => (
            <li key={shape} className="grid grid-cols-[1.25rem_1fr] gap-x-3">
              <StatusGlyph shape={shape} className={`size-5 ${colour}`} />
              <div>
                <p className="text-data font-medium">{name}</p>
                <p className="text-data text-secondary">{meaning}</p>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel level={3} title="Colour">
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {COLOURS.map(([group, tokens]) => (
              <div key={group}>
                <h4 className="mb-1.5 text-label text-muted">{group}</h4>
                <ul className="grid gap-1.5">
                  {tokens.map(([name, use]) => (
                    <li key={name} className="flex items-center gap-2.5 text-data">
                      <span
                        aria-hidden
                        className="size-6 shrink-0 rounded-md border border-line-strong"
                        style={{ background: `var(--${name})` }}
                      />
                      <span>{use}</span>
                      <span className="ml-auto font-mono text-caption whitespace-nowrap text-muted">{name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Panel>
        <Panel level={3} title="Text" flush>
          <ul>
            {TEXT_STYLES.map(([name, sample]) => (
              <li
                key={name}
                className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 border-t border-line px-4 py-2 first:border-t-0"
              >
                {sample}
                <span className="text-caption text-muted">{name}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
