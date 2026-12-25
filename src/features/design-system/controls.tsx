"use client";

import { useQuery } from "@tanstack/react-query";
import { Copy, Ellipsis, Pencil, RefreshCw, Shield, Trash2, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Checkbox, ChoiceGroup, Field, Input, Switch, Textarea } from "@/components/ui/field";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@/components/ui/menu";
import { Notice } from "@/components/ui/notice";
import { Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { HelpTip } from "@/components/ui/tooltip";
import type { ExecutionMode } from "@/domain/types";
import { queries } from "@/hooks/queries";
import { toast } from "@/state/toasts";
import { fieldErrors, restrictionSchema } from "@/validation";

export function Controls() {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <div className="grid gap-4">
        <Buttons />
        <Choices />
      </div>
      <SampleForm />
    </div>
  );
}

function Buttons() {
  const [loading, setLoading] = useState(false);
  const load = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      toast({ tone: "success", title: "Finished loading" });
    }, 1500);
  };
  const say = (title: string) => () => toast({ title });
  return (
    <Panel level={3} title="Buttons and menus">
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            onClick={() =>
              toast({ tone: "pending", title: "Request sent", description: "Nothing has been confirmed yet." })
            }
          >
            Primary
          </Button>
          <Button onClick={say("Secondary button pressed")}>Secondary</Button>
          <Button variant="outline" onClick={say("Outline button pressed")}>
            Outline
          </Button>
          <Button variant="ghost" onClick={say("Quiet button pressed")}>
            Quiet
          </Button>
          <Button
            variant="destructive"
            icon={Trash2}
            onClick={() =>
              toast({ tone: "error", title: "Could not remove it", description: "The provider refused. Nothing changed." })
            }
          >
            Destructive
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button icon={RefreshCw} loading={loading} onClick={load}>
            Load for a moment
          </Button>
          <Button icon={Shield} disabledReason="GreenFarm does not support this action.">
            Unavailable
          </Button>
          <Button size="sm" onClick={say("Small button pressed")}>
            Small
          </Button>
          <IconButton icon={RefreshCw} label="Refresh" onClick={say("Refreshed")} />
          <Menu trigger={<IconButton icon={Ellipsis} label="More actions" />}>
            <MenuLabel>Incident</MenuLabel>
            <MenuItem icon={UserPlus} onSelect={say("Assigned to you")}>
              Assign to me
            </MenuItem>
            <MenuItem icon={Copy} onSelect={say("Link copied")}>
              Copy link
            </MenuItem>
            <MenuItem icon={Pencil} disabled hint="Only administrators can do this." onSelect={() => {}}>
              Change severity
            </MenuItem>
            <MenuSeparator />
            <MenuItem icon={Trash2} destructive onSelect={say("Marked as false positive")}>
              Mark as false positive
            </MenuItem>
          </Menu>
          <HelpTip label="Approximate location">
            Derived from the IP address. VPNs and mobile networks can place it in another city or country.
          </HelpTip>
        </div>
      </div>
    </Panel>
  );
}

function Choices() {
  const [mode, setMode] = useState<ExecutionMode>("monitor_only");
  const [flagged, setFlagged] = useState(true);
  const [live, setLive] = useState(true);
  return (
    <Panel level={3} title="Choices">
      <div className="grid gap-4">
        <ChoiceGroup
          label="Execution mode"
          value={mode}
          onValueChange={setMode}
          options={[
            { value: "monitor_only", label: "Monitor only", description: "Records matches. Never acts." },
            {
              value: "require_approval",
              label: "Require approval",
              description: "Prepares the response and waits for an administrator.",
            },
            {
              value: "automatic",
              label: "Automatic",
              description: "Requests the response without waiting. Meant for narrow, well-tested rules.",
            },
          ]}
        />
        <Checkbox
          label="Only sessions flagged by a rule"
          description="Hides sessions that no rule matched."
          checked={flagged}
          onCheckedChange={(checked) => setFlagged(checked === true)}
        />
        <Switch
          label="Update the list while events arrive"
          description="Pause it to read without rows moving."
          checked={live}
          onCheckedChange={setLive}
        />
      </div>
    </Panel>
  );
}

const DURATIONS = [
  { value: "60", label: "1 hour" },
  { value: "1440", label: "24 hours", description: "Recommended" },
  { value: "10080", label: "7 days" },
];

function SampleForm() {
  const { data: applications = [] } = useQuery(queries.applications());
  const [values, setValues] = useState({ applicationId: "", ip: "", durationMinutes: "1440", reason: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (change: Partial<typeof values>) => setValues((current) => ({ ...current, ...change }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = restrictionSchema.safeParse({
      ...values,
      type: "block",
      durationMinutes: Number(values.durationMinutes),
    });
    setErrors(result.success ? {} : fieldErrors(result.error));
    if (result.success) {
      toast({ title: "The details are valid", description: "This sample form does not send anything." });
    }
  };
  return (
    <Panel level={3} title="Form with validation" description="Submit it empty to see how problems are explained.">
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Notice tone="warning" title="An IP address can be shared">
          Offices, mobile networks and VPNs put many people behind one address. A block affects all of them.
        </Notice>
        <Field label="Application" required error={errors.applicationId}>
          <Select
            value={values.applicationId || undefined}
            onValueChange={(applicationId) => set({ applicationId })}
            placeholder="Choose an application"
            options={applications.map(({ id, name }) => ({ value: id, label: name }))}
          />
        </Field>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field label="IP address" required error={errors.ip} hint="IPv4 or IPv6">
            <Input
              value={values.ip}
              onChange={(event) => set({ ip: event.target.value })}
              placeholder="203.0.113.24"
              className="font-mono"
              spellCheck={false}
            />
          </Field>
          <Field label="Duration" required error={errors.durationMinutes}>
            <Select
              value={values.durationMinutes}
              onValueChange={(durationMinutes) => set({ durationMinutes })}
              options={DURATIONS}
            />
          </Field>
        </div>
        <Field label="Reason" required error={errors.reason}>
          <Textarea value={values.reason} onChange={(event) => set({ reason: event.target.value })} />
        </Field>
        <Button type="submit" variant="primary" className="justify-self-start">
          Check the details
        </Button>
      </form>
    </Panel>
  );
}
