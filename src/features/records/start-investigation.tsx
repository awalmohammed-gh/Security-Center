"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { AppliesTo } from "@/components/security/application";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { severityLabel } from "@/domain/labels";
import { SEVERITIES, type SecurityEvent, type Severity } from "@/domain/types";
import { queries, useServiceMutation } from "@/hooks/queries";
import { describeError } from "@/services/errors";
import { usePreview } from "@/state/preview";
import { toast } from "@/state/toasts";
import { incidentTitleSchema, reasonSchema } from "@/validation";

/** Opens an incident for one event, and continues on its page. */
export function StartInvestigation({ event, onClose }: { event: SecurityEvent; onClose: () => void }) {
  const formId = useId();
  const router = useRouter();
  const closePreview = usePreview((state) => state.close);
  const { data: application } = useQuery(queries.application(event.applicationId));
  const [title, setTitle] = useState(event.title);
  const [severity, setSeverity] = useState<Severity>(event.severity === "info" ? "low" : event.severity);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const create = useServiceMutation(
    (service, input: { eventId: string; title: string; severity: Severity; reason: string }) =>
      service.incidents.createFromEvent(input),
  );

  const checkedTitle = incidentTitleSchema.safeParse(title);
  const checkedReason = reasonSchema.safeParse(reason);
  const problem = create.error && describeError(create.error);

  function submit(submission: FormEvent) {
    submission.preventDefault();
    setSubmitted(true);
    if (!checkedTitle.success || !checkedReason.success || create.isPending) return;
    create.mutate(
      { eventId: event.id, title: checkedTitle.data, severity, reason: checkedReason.data },
      {
        onSuccess: ({ id }) => {
          onClose();
          closePreview();
          toast({ tone: "success", title: `${id} opened`, description: "It is assigned to you." });
          router.push(`/incidents/${id}`);
        },
      },
    );
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Begin an investigation"
      description="Opens an incident with this event as its first evidence, and assigns it to you."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="primary" loading={create.isPending}>
            Open incident
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="grid gap-4">
        {application && (
          <AppliesTo
            application={application}
            targets={[
              ["Event", <span key="v">{event.title}</span>],
              ["Event id", event.id],
            ]}
          />
        )}
        <Field
          label="Title"
          required
          error={submitted && !checkedTitle.success ? checkedTitle.error.issues[0].message : undefined}
        >
          <Input value={title} onChange={(change) => setTitle(change.target.value)} />
        </Field>
        <Field label="Severity" required hint="Your judgement. The severity of the event does not change.">
          <Select
            value={severity}
            onValueChange={setSeverity}
            options={SEVERITIES.map((value) => ({ value, label: severityLabel[value] }))}
          />
        </Field>
        <Field
          label="Why does this need an investigation?"
          required
          hint="Shown on the incident and kept in the audit log with your name."
          error={submitted && !checkedReason.success ? checkedReason.error.issues[0].message : undefined}
        >
          <Textarea value={reason} onChange={(change) => setReason(change.target.value)} />
        </Field>
        {problem && (
          <Notice tone="error" title={problem.title} live>
            {problem.message} {problem.guidance}
          </Notice>
        )}
      </form>
    </Dialog>
  );
}
