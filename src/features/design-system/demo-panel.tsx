"use client";

import { useQuery } from "@tanstack/react-query";
import { Play, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { roleLabel } from "@/domain/labels";
import { queries, usePermissions } from "@/hooks/queries";
import { useDemo } from "@/hooks/use-demo";
import type { DemoFault, ScenarioId } from "@/services/contracts";
import { toast } from "@/state/toasts";

const FAULTS: { value: DemoFault; label: string }[] = [
  { value: "none", label: "No failure" },
  { value: "unavailable", label: "Event data unavailable" },
  { value: "rate_limited", label: "Too many requests" },
  { value: "forbidden", label: "Access refused" },
];

/** Drives the simulation: who is acting, what happens, and what goes wrong. */
export function DemoPanel() {
  const demo = useDemo();
  const { data: team } = useQuery(queries.team());
  const { member } = usePermissions();
  const [scenario, setScenario] = useState<ScenarioId>("compromised_session");
  // The service holds the current failure. Changing it here only needs a new render.
  const [, rerender] = useState(0);

  const run = () => {
    const result = demo?.runScenario(scenario);
    if (result) toast({ title: "Scenario added to the demo", description: result.summary });
  };
  return (
    <Panel
      title="Demonstration controls"
      description="Everything below reacts to these. Nothing leaves this browser tab."
      actions={
        <Button
          size="sm"
          variant="outline"
          icon={RotateCcw}
          onClick={() => {
            demo?.reset();
            rerender((n) => n + 1);
            toast({ title: "Demo data was reset" });
          }}
        >
          Reset demo data
        </Button>
      }
    >
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1.4fr_1fr_auto]">
        <Field label="Act as" required hint={member && roleLabel[member.role]}>
          <Select
            value={member?.id}
            onValueChange={(id) => demo?.actAs(id)}
            placeholder="Loading…"
            options={(team ?? [])
              .filter(({ status }) => status === "active")
              .map(({ id, name, role }) => ({ value: id, label: name, description: roleLabel[role] }))}
          />
        </Field>
        <Field
          label="Scenario"
          required
          hint={demo?.scenarios.find(({ id }) => id === scenario)?.description}
        >
          <div className="flex gap-2">
            <Select
              label="Scenario"
              value={scenario}
              onValueChange={setScenario}
              options={(demo?.scenarios ?? []).map(({ id, name }) => ({ value: id, label: name }))}
            />
            <Button icon={Play} onClick={run} className="pointer-coarse:h-11">
              Run
            </Button>
          </div>
        </Field>
        <Field label="Simulated failure" required hint="Applies to every request until switched off.">
          <Select
            value={demo?.fault ?? "none"}
            onValueChange={(fault) => {
              demo?.setFault(fault);
              rerender((n) => n + 1);
            }}
            options={FAULTS}
          />
        </Field>
        <div className="grid gap-1.5">
          <span className="text-label text-secondary">Next action</span>
          <Button
            onClick={() => {
              demo?.failNextAction();
              toast({ tone: "warning", title: "The next response action will fail" });
            }}
          >
            Make it fail
          </Button>
        </div>
      </div>
    </Panel>
  );
}
