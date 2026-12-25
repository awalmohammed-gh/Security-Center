"use client";

import { useQuery } from "@tanstack/react-query";
import { AppName } from "@/components/security/application";
import { SeverityIcon } from "@/components/security/severity";
import { SessionStatusText } from "@/components/security/status";
import { Properties } from "@/components/ui/details";
import { Sheet } from "@/components/ui/dialog";
import { QueryView, Skeleton } from "@/components/ui/states";
import { Copyable, Mono, RelativeTime } from "@/components/ui/text";
import { severityLabel } from "@/domain/labels";
import { queries } from "@/hooks/queries";
import { RecordLink } from "./record-link";
import type { RecordSheetProps } from "./record-preview";
import { SheetSection } from "./sheet-section";

/** An account of a connected application, as far as its records mention it. */
export function AccountSheet({ id, applicationId, onClose }: RecordSheetProps & { applicationId: string }) {
  const sessions = useQuery(queries.sessions(applicationId));
  const events = useQuery(queries.events({ scope: applicationId, subject: id, page: 1, pageSize: 5 }));
  const own = sessions.data?.filter(({ account }) => account.id === id) ?? [];
  const account = own[0]?.account ?? events.data?.items.find((event) => event.account?.id === id)?.account;
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      recordId={id}
      eyebrow="Application account"
      title={account?.label ?? id}
    >
      <div className="grid gap-5">
        <Properties
          items={[
            ["Application", <AppName key="v" id={applicationId} />],
            ["Account", <Copyable key="v" value={id} label="account id" />],
            ["Role", account?.role],
            ["Privileged", account && (account.privileged ? "Yes, it can change the application" : "No")],
          ]}
        />
        <SheetSection title="Sessions">
          <QueryView query={sessions} skeleton={<Skeleton className="h-16 rounded-md" />}>
            {() =>
              own.length === 0 ? (
                <p className="text-data text-muted">No session was reported for this account.</p>
              ) : (
                <ul className="grid gap-1.5 text-data">
                  {own.map((session) => (
                    <li key={session.id} className="flex flex-wrap items-center justify-between gap-x-4">
                      <RecordLink record={{ kind: "session", id: session.id, applicationId }}>
                        <Mono>{session.id}</Mono>
                      </RecordLink>
                      <SessionStatusText status={session.status} />
                    </li>
                  ))}
                </ul>
              )
            }
          </QueryView>
        </SheetSection>
        <SheetSection title="Latest events">
          <QueryView query={events} skeleton={<Skeleton className="h-28 rounded-md" />}>
            {({ items }) =>
              items.length === 0 ? (
                <p className="text-data text-muted">No event mentions this account.</p>
              ) : (
                <ul className="grid gap-1.5 text-data">
                  {items.map((event) => (
                    <li key={event.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2.5">
                      <SeverityIcon severity={event.severity} />
                      <RecordLink record={{ kind: "event", id: event.id, applicationId }}>
                        <span className="sr-only">{severityLabel[event.severity]}: </span>
                        {event.title}
                      </RecordLink>
                      <RelativeTime iso={event.occurredAt} className="text-muted" />
                    </li>
                  ))}
                </ul>
              )
            }
          </QueryView>
        </SheetSection>
      </div>
    </Sheet>
  );
}
