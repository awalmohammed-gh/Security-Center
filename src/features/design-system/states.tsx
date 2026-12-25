"use client";

import { Radar } from "lucide-react";
import { useState } from "react";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Panel } from "@/components/ui/panel";
import { ErrorState } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { ServiceError } from "@/services/errors";
import { toast } from "@/state/toasts";

const ERRORS = {
  unavailable: new ServiceError("unavailable", "The event service did not answer in time."),
  rate_limited: new ServiceError("rate_limited", "The administration service received too many requests.", 20),
  forbidden: new ServiceError("forbidden", "Your role does not include Dwadie."),
  not_found: new ServiceError("not_found", "Incident INC-9999 does not exist."),
};
type ErrorCode = keyof typeof ERRORS;

export function States() {
  const [code, setCode] = useState<ErrorCode>("unavailable");
  return (
    <>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel level={3} title="Loading" flush>
          <DataTable
            caption="Example"
            columns={["Event", "Time", "Severity"].map((header) => ({ id: header, header, cell: () => null }))}
            rows={undefined}
            rowKey={() => ""}
            skeletonRows={3}
            empty={null}
          />
        </Panel>
        <Panel level={3} title="Nothing to show">
          <EmptyState icon={Radar} title="No active incidents">
            Rexal is receiving events from 2 applications. New incidents will appear here.
          </EmptyState>
        </Panel>
      </div>
      <Panel level={3} title="Failures" description="Each one says what happened and what to do. Retry appears only where it can help.">
        <Tabs
          label="Kinds of failure"
          value={code}
          onValueChange={setCode}
          tabs={[
            { value: "unavailable", label: "Unavailable" },
            { value: "rate_limited", label: "Rate limited" },
            { value: "forbidden", label: "No access" },
            { value: "not_found", label: "Not found" },
          ]}
        >
          <ErrorState
            key={code}
            error={ERRORS[code]}
            onRetry={() => toast({ title: "Tried again", description: "This example always fails." })}
          />
        </Tabs>
      </Panel>
      <Panel level={3} title="Notices">
        <div className="grid gap-3 md:grid-cols-2">
          <Notice title="Times are shown in your time zone">Hover a time to see the zone and the year.</Notice>
          <Notice tone="demo" title="Demonstration only">
            No real firewall is connected. This changes the demo records.
          </Notice>
          <Notice tone="warning" title="Dwadie is degraded">
            Some events arrive late, so recent activity may be missing.
          </Notice>
          <Notice tone="error" title="The restriction could not be confirmed">
            The provider refused the request. Nothing is blocked.
          </Notice>
          <Notice tone="locked" title="Read-only access">
            Your role can review incidents, but not change them.
          </Notice>
        </div>
      </Panel>
    </>
  );
}
