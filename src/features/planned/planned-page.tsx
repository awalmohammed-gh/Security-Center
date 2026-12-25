"use client";

import { CalendarClock } from "lucide-react";
import type { Route } from "next";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Tag } from "@/components/ui/tag";
import { locate } from "@/features/shell/navigation";
import { PLANS } from "./plans";

/**
 * Stands in for a page until its phase is built. It says so plainly, instead
 * of showing controls that do nothing.
 */
export function PlannedPage({ path }: { path: Route }) {
  const { phase, description, offers } = PLANS[path];
  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader
        title={locate(path)?.item.title ?? "Planned page"}
        description={description}
        tags={<Tag icon={CalendarClock}>Planned for Phase {phase}</Tag>}
      />
      <Panel title="What this page will offer" description="It is not built yet, so there is nothing to use here.">
        <ul className="grid list-disc gap-1.5 pl-4 text-body marker:text-muted">
          {offers.map((offer) => (
            <li key={offer}>{offer}</li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
