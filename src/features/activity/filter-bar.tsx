"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, SearchInput } from "@/components/ui/field";
import { Popover } from "@/components/ui/popover";
import { MultiSelect, Select } from "@/components/ui/select";
import { CountBadge, FilterChips, type ActiveFilter } from "@/components/ui/tag";
import { categoryLabel, outcomeLabel, severityLabel } from "@/domain/labels";
import { EVENT_CATEGORIES, EVENT_OUTCOMES, EVENT_SEVERITIES } from "@/domain/types";
import { queries, useScope } from "@/hooks/queries";
import { useSearchDraft } from "@/hooks/use-url-filters";
import { cn } from "@/lib/cn";
import { ipSchema } from "@/validation";
import { NO_EVENT_FILTERS, type EventFilters } from "./event-filters";

type Change = (changes: Record<string, string | string[] | undefined>) => void;

interface FilterBarProps {
  filters: EventFilters;
  onChange: Change;
}

/** Every filter of the event list, and what is set right now. All of them apply together. */
export function FilterBar({ filters, onChange }: FilterBarProps) {
  const { scope, application, setScope } = useScope();
  const { data: applications = [] } = useQuery(queries.applications());
  const { data: rules = [] } = useQuery(queries.rules(scope));
  const [search, setSearch] = useSearchDraft(filters.search ?? "", (q) => onChange({ q }));

  const listed = <T extends string>(name: string, label: string, values: T[], names: Record<T, string>): ActiveFilter[] =>
    values.map((value) => ({
      id: `${name}-${value}`,
      label,
      value: names[value],
      onRemove: () => onChange({ [name]: values.filter((other) => other !== value) }),
    }));
  const single = (name: string, label: string, value: string | undefined): ActiveFilter[] =>
    value ? [{ id: name, label, value, onRemove: () => onChange({ [name]: undefined }) }] : [];

  return (
    <div className="grid gap-2 border-b border-line p-3">
      <div className="flex flex-wrap gap-2">
        <SearchInput
          label="Search events"
          placeholder="Title, account, endpoint, id…"
          value={search}
          onValueChange={setSearch}
          className="w-full sm:w-64"
        />
        <Select
          label="Application"
          value={scope}
          onValueChange={setScope}
          options={[
            { value: "all", label: "All applications" },
            ...applications.map(({ id, name }) => ({ value: id, label: name })),
          ]}
          className="w-full sm:w-44"
        />
        <MultiSelect
          label="Category"
          value={filters.categories}
          onValueChange={(category) => onChange({ category })}
          options={EVENT_CATEGORIES.map((value) => ({ value, label: categoryLabel[value] }))}
        />
        <MultiSelect
          label="Severity"
          value={filters.severities}
          onValueChange={(severity) => onChange({ severity })}
          options={EVENT_SEVERITIES.map((value) => ({ value, label: severityLabel[value] }))}
        />
        <MultiSelect
          label="Outcome"
          value={filters.outcomes}
          onValueChange={(outcome) => onChange({ outcome })}
          options={EVENT_OUTCOMES.map((value) => ({ value, label: outcomeLabel[value] }))}
        />
        <ExactFilters filters={filters} rules={rules} onChange={onChange} />
      </div>
      <FilterChips
        onReset={() => {
          setScope("all");
          onChange(NO_EVENT_FILTERS);
        }}
        filters={[
          ...(application
            ? [{ id: "app", label: "Application", value: application.name, onRemove: () => setScope("all") }]
            : []),
          ...single("q", "Search", filters.search),
          ...listed("category", "Category", filters.categories, categoryLabel),
          ...listed("severity", "Severity", filters.severities, severityLabel),
          ...listed("outcome", "Outcome", filters.outcomes, outcomeLabel),
          ...single("ip", "Source IP", filters.sourceIp),
          ...single("subject", "Account or session", filters.subject),
          ...single("rule", "Rule", rules.find(({ id }) => id === filters.ruleId)?.name ?? filters.ruleId),
          ...single("incident", "Incident", filters.incidentId),
        ]}
      />
    </div>
  );
}

const ANY_RULE = "any";

interface ExactFiltersProps extends FilterBarProps {
  rules: { id: string; name: string }[];
}

/** The filters that need an exact value. They have their own form, so half an address never filters anything. */
function ExactFilters({ filters, rules, onChange }: ExactFiltersProps) {
  const [open, setOpen] = useState(false);
  const count = [filters.sourceIp, filters.subject, filters.ruleId].filter(Boolean).length;
  return (
    <Popover
      label="Source, account and rule"
      open={open}
      onOpenChange={setOpen}
      className="w-80"
      trigger={
        <button
          type="button"
          className={cn(
            "inline-flex h-9 shrink-0 items-center gap-2 rounded-md border border-line-strong px-3 text-data text-ink",
            "hover:bg-hover pointer-coarse:h-11",
            count > 0 && "border-accent bg-accent-soft",
          )}
        >
          Source, account, rule
          {count > 0 && <CountBadge tone="accent">{count}</CountBadge>}
          <ChevronDown className="size-4 text-muted" aria-hidden />
        </button>
      }
    >
      <ExactForm
        filters={filters}
        rules={rules}
        onChange={(changes) => {
          onChange(changes);
          setOpen(false);
        }}
      />
    </Popover>
  );
}

function ExactForm({ filters, rules, onChange }: ExactFiltersProps) {
  const [ip, setIp] = useState(filters.sourceIp ?? "");
  const [subject, setSubject] = useState(filters.subject ?? "");
  const [rule, setRule] = useState(filters.ruleId ?? ANY_RULE);
  const [error, setError] = useState<string>();

  function submit(event: FormEvent) {
    event.preventDefault();
    const address = ip.trim() ? ipSchema.safeParse(ip) : undefined;
    if (address && !address.success) return setError(address.error.issues[0].message);
    onChange({ ip: address?.data, subject, rule: rule === ANY_RULE ? undefined : rule });
  }
  return (
    <form onSubmit={submit} noValidate className="grid gap-3 overflow-y-auto p-3">
      <Field label="Source IP" error={error}>
        <Input value={ip} onChange={(event) => setIp(event.target.value)} spellCheck={false} className="font-mono" />
      </Field>
      <Field label="Account or session id" hint="The complete identifier, for example usr_gf_4410.">
        <Input
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          spellCheck={false}
          className="font-mono"
        />
      </Field>
      <Field label="Matched rule">
        <Select
          value={rule}
          onValueChange={setRule}
          options={[
            { value: ANY_RULE, label: "With or without a rule" },
            ...rules.map(({ id, name }) => ({ value: id, label: name })),
          ]}
        />
      </Field>
      <Button type="submit" variant="primary">
        Apply
      </Button>
    </form>
  );
}
