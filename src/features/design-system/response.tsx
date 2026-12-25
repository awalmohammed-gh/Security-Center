"use client";

import { useQuery } from "@tanstack/react-query";
import { MonitorSmartphone } from "lucide-react";
import { useState } from "react";
import { AppName } from "@/components/security/application";
import { SessionStatusText } from "@/components/security/status";
import { Timeline } from "@/components/security/timeline";
import { DataTable, Pagination, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { QueryView, Skeleton } from "@/components/ui/states";
import { Tag } from "@/components/ui/tag";
import { Mono, RelativeTime } from "@/components/ui/text";
import type { AppSession } from "@/domain/types";
import { queries, useScope } from "@/hooks/queries";
import { SessionSheet } from "@/features/sessions/session-sheet";
import { useTable } from "@/hooks/use-table";

const COLUMNS: Column<AppSession>[] = [
  { id: "account", header: "Account", primary: true, sortable: "asc", cell: ({ account }) => account.label },
  { id: "application", header: "Application", cell: (session) => <AppName id={session.applicationId} /> },
  { id: "status", header: "Status", sortable: "asc", cell: (session) => <SessionStatusText status={session.status} /> },
  {
    id: "risk",
    header: "Risk",
    sortable: "desc",
    cell: ({ riskReasons }) =>
      riskReasons.length > 0 ? (
        <Tag tone="warn">
          {riskReasons.length} {riskReasons.length === 1 ? "indicator" : "indicators"}
        </Tag>
      ) : (
        <span className="text-muted">No rule matched</span>
      ),
  },
  { id: "sourceIp", header: "Source IP", wideOnly: true, cell: (session) => <Mono>{session.sourceIp}</Mono> },
  {
    id: "lastActivity",
    header: "Last activity",
    sortable: "desc",
    align: "end",
    cell: (session) => <RelativeTime iso={session.lastActivityAt} />,
  },
];

const SORT_BY: Record<string, (session: AppSession) => string | number> = {
  account: ({ account }) => account.label,
  status: ({ status }) => status,
  risk: ({ riskReasons }) => riskReasons.length,
  lastActivity: ({ lastActivityAt }) => lastActivityAt,
};

export function Response() {
  const { scope } = useScope();
  const sessions = useQuery(queries.sessions(scope));
  const incident = useQuery(queries.incident("INC-1046"));
  const table = useTable(sessions.data, { sortBy: SORT_BY, initialSort: { key: "risk", direction: "desc" } });
  const [openId, setOpenId] = useState<string>();

  const shared = {
    caption: "Sessions",
    columns: COLUMNS,
    rowKey: (session: AppSession) => session.id,
    sort: table.sort,
    onSortChange: table.onSortChange,
  };
  return (
    <>
      <Panel level={3} title="Sessions" description="Choose one to see its details beside the list." flush>
        <QueryView query={sessions} skeleton={<DataTable {...shared} rows={undefined} empty={null} />}>
          {() => (
            <DataTable
              {...shared}
              rows={table.rows}
              onOpen={(session) => setOpenId(session.id)}
              openKey={openId}
              empty={
                <EmptyState icon={MonitorSmartphone} title="No sessions reported">
                  This application does not share its sessions with Rexal, or none are active.
                </EmptyState>
              }
              footer={<Pagination noun="sessions" {...table.pagination} />}
            />
          )}
        </QueryView>
      </Panel>
      {openId && <SessionSheet id={openId} onClose={() => setOpenId(undefined)} />}
      <Panel level={3} title="Timeline" description="Detections, people and confirmed results keep their own symbol.">
        <QueryView query={incident} skeleton={<Skeleton className="h-60 rounded-md" />}>
          {({ timeline }) => <Timeline entries={timeline} />}
        </QueryView>
      </Panel>
    </>
  );
}
