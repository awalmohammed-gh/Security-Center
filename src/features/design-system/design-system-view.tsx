"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SegmentedControl } from "@/components/ui/tabs";
import { DemoTag } from "@/components/ui/tag";
import { DemoControls, ResetDemoButton } from "@/features/demo/demo-controls";
import { START_PAGE } from "@/lib/return-path";
import { usePreferences } from "@/state/preferences";
import { Controls } from "./controls";
import { Data } from "./data";
import { Foundations } from "./foundations";
import { Response } from "./response";
import { States } from "./states";
import { Statuses } from "./statuses";

const SECTIONS: { id: string; title: string; intro: string; content: ReactNode }[] = [
  {
    id: "foundations",
    title: "Foundations",
    intro: "The rules everything else follows: status shapes, colours and text styles.",
    content: <Foundations />,
  },
  {
    id: "controls",
    title: "Controls",
    intro: "Buttons, menus and form fields. All of them work with the keyboard.",
    content: <Controls />,
  },
  {
    id: "statuses",
    title: "Severity and status",
    intro: "Every state a record can be in. The shape and the words carry the meaning, the colour repeats it.",
    content: <Statuses />,
  },
  {
    id: "data",
    title: "Data",
    intro: "Figures, charts and tables, counted from the same simulated records.",
    content: <Data />,
  },
  {
    id: "response",
    title: "Response",
    intro: "Open a session and revoke it to follow an action from the request to its confirmed result.",
    content: <Response />,
  },
  {
    id: "states",
    title: "States",
    intro: "What appears while data loads, when there is none, and when something fails.",
    content: <States />,
  },
];

export function DesignSystemView() {
  return (
    <>
      <div className="top-0 z-30 border-b border-line bg-canvas sm:sticky">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5 sm:px-6">
          <Link href={START_PAGE} aria-label="Back to the console" className="rounded-md">
            <Logo />
          </Link>
          <Appearance />
        </div>
      </div>
      <main className="mx-auto grid max-w-7xl gap-8 px-4 pt-6 pb-24 sm:px-6">
        <PageHeader
          title="Design system"
          description="The parts the console is built from, connected to simulated data. Use it to review the design before the pages are built."
          tags={<DemoTag />}
        />
        <Panel
          title="Demonstration controls"
          description="Everything below reacts to these. Nothing leaves this browser tab."
          actions={<ResetDemoButton />}
        >
          <DemoControls />
        </Panel>
        <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[10rem_minmax(0,1fr)]">
          <nav aria-label="Sections" className="lg:sticky lg:top-20 lg:self-start">
            <ul className="-mx-2 flex flex-wrap lg:grid">
              {SECTIONS.map(({ id, title }) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="flex h-8 items-center rounded-md px-2 text-data text-secondary hover:bg-hover hover:text-ink pointer-coarse:h-11"
                  >
                    {title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="grid gap-12">
            {SECTIONS.map(({ id, title, intro, content }) => (
              <section key={id} id={id} aria-labelledby={`${id}-title`} className="grid scroll-mt-4 gap-4 sm:scroll-mt-20">
                <div>
                  <h2 id={`${id}-title`} className="text-section">
                    {title}
                  </h2>
                  <p className="text-data text-secondary">{intro}</p>
                </div>
                {content}
              </section>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}

function Appearance() {
  const { theme, density, update } = usePreferences();
  return (
    <div className="flex flex-wrap gap-2">
      <SegmentedControl
        label="Theme"
        value={theme}
        onValueChange={(next) => update({ theme: next })}
        options={[
          { value: "dark", label: "Dark" },
          { value: "light", label: "Light" },
          { value: "system", label: "System" },
        ]}
      />
      <SegmentedControl
        label="Density"
        value={density}
        onValueChange={(next) => update({ density: next })}
        options={[
          { value: "comfortable", label: "Comfortable" },
          { value: "compact", label: "Compact" },
        ]}
      />
    </div>
  );
}
