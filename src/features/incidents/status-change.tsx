"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { AppliesTo } from "@/components/security/application";
import { IncidentStatusText } from "@/components/security/status";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Menu, MenuItem } from "@/components/ui/menu";
import { statusNeedsReason } from "@/domain/incidents";
import { incidentStatusLabel } from "@/domain/labels";
import { INCIDENT_STATUSES, type Application, type Incident, type IncidentStatus } from "@/domain/types";
import { useServiceMutation } from "@/hooks/queries";
import { describeError } from "@/services/errors";
import { toast } from "@/state/toasts";

const HINTS: Record<IncidentStatus, string> = {
  open: "Nobody works on it yet",
  investigating: "Somebody is finding out what happened",
  contained: "Under control, but not finished",
  resolved: "Finished, with a finding",
  false_positive: "The activity was harmless",
};

const EFFECTS: Record<IncidentStatus, string[]> = {
  open: ["The incident returns to the work that is waiting."],
  investigating: ["The incident returns to the work in progress."],
  contained: [
    "Records your judgement that the threat is under control.",
    "Blocks or revokes nothing by itself. Use a response action for that.",
  ],
  resolved: [
    "Closes the incident. Your reason becomes its finding in Investigation History.",
    "Restrictions and suspensions that are in force stay until they end or are removed.",
  ],
  false_positive: [
    "Closes the incident as harmless. Your reason becomes its finding in Investigation History.",
    "The rule keeps matching. It does not learn from this.",
  ],
};

interface StatusDialogProps {
  incident: Incident;
  application: Application;
  /** The status to change to. */
  status: IncidentStatus;
  onClose: () => void;
}

/** Asks for the reason of a status change. */
export function StatusDialog({ incident, application, status, onClose }: StatusDialogProps) {
  // The version that was on screen when the dialog opened. If somebody else
  // changes the incident meanwhile, this decision was made on old information.
  const [expectedVersion] = useState(incident.version);
  const change = useChangeStatus();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={status === "false_positive" ? "Mark as false positive?" : `Change status to ${incidentStatusLabel[status]}?`}
      tone="primary"
      scope={
        <AppliesTo
          application={application}
          targets={[
            ["Incident", incident.id],
            ["Now", <IncidentStatusText key="v" status={incident.status} />],
            ["Then", <IncidentStatusText key="v" status={status} />],
          ]}
        />
      }
      effects={EFFECTS[status]}
      reversibility="The status can be changed again. Every change stays in the timeline."
      confirmLabel={status === "false_positive" ? "Mark as false positive" : "Change status"}
      onConfirm={async (reason) => {
        await change.mutateAsync({ id: incident.id, status, reason, expectedVersion });
        toast({ tone: "success", title: `${incident.id} is now ${incidentStatusLabel[status].toLowerCase()}` });
      }}
    />
  );
}

const useChangeStatus = () =>
  useServiceMutation(
    (service, input: { id: string; status: IncidentStatus; reason?: string; expectedVersion: number }) =>
      service.incidents.setStatus(input),
  );

export function StatusMenu({ incident, application }: { incident: Incident; application: Application }) {
  const [asking, setAsking] = useState<IncidentStatus>();
  const change = useChangeStatus();

  function choose(status: IncidentStatus) {
    if (statusNeedsReason(incident.status, status)) return setAsking(status);
    change.mutate(
      { id: incident.id, status, expectedVersion: incident.version },
      {
        onSuccess: () =>
          toast({ tone: "success", title: `${incident.id} is now ${incidentStatusLabel[status].toLowerCase()}` }),
        onError: (error) => {
          const { title, message } = describeError(error);
          toast({ tone: "error", title, description: message });
        },
      },
    );
  }
  return (
    <>
      <Menu
        trigger={
          <Button loading={change.isPending}>
            Change status
            <ChevronDown className="size-4 text-muted" aria-hidden />
          </Button>
        }
      >
        {INCIDENT_STATUSES.filter((status) => status !== incident.status).map((status) => (
          <MenuItem key={status} hint={HINTS[status]} onSelect={() => choose(status)}>
            <IncidentStatusText status={status} />
          </MenuItem>
        ))}
      </Menu>
      {asking && (
        <StatusDialog
          incident={incident}
          application={application}
          status={asking}
          onClose={() => setAsking(undefined)}
        />
      )}
    </>
  );
}
