"use client";

import { useQuery } from "@tanstack/react-query";
import { Bell, BellOff } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AppName } from "@/components/security/application";
import { SeverityIcon } from "@/components/security/severity";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Popover } from "@/components/ui/popover";
import { QueryView, Skeleton } from "@/components/ui/states";
import { CountBadge } from "@/components/ui/tag";
import { RelativeTime } from "@/components/ui/text";
import { severityLabel } from "@/domain/labels";
import type { AppNotification } from "@/domain/types";
import { queries, useServiceMutation } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { describeError } from "@/services/errors";
import { usePreview } from "@/state/preview";
import { toast } from "@/state/toasts";

const SHOWN = 8;

/**
 * The latest notifications of every application the member may see. The chosen
 * scope does not hide any, so a serious one elsewhere is not missed.
 */
export function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const query = useQuery(queries.notifications());
  const show = usePreview((state) => state.show);
  const markRead = useServiceMutation((service, ids: string[] | "all") => service.notifications.markRead(ids));
  const unread = query.data?.filter(({ read }) => !read).length ?? 0;

  function select({ id, read, link, applicationId = "all" }: AppNotification) {
    if (!read) markRead.mutate([id]);
    if (!link) return;
    show({ kind: link.type, id: link.id, applicationId });
    setOpen(false);
  }
  return (
    <Popover
      label="Notifications"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button
          type="button"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          className="relative grid size-9 shrink-0 place-items-center rounded-md text-secondary hover:bg-hover hover:text-ink pointer-coarse:size-11"
        >
          <Bell className="size-4" aria-hidden />
          {unread > 0 && (
            <span className="absolute top-0 right-0">
              <CountBadge tone="accent">{unread > 99 ? "99+" : unread}</CountBadge>
            </span>
          )}
        </button>
      }
    >
      <div className="flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-2">
        <div>
          <h2 className="text-panel">Notifications</h2>
          <p className="text-caption text-muted">From every application you can access</p>
        </div>
        {unread > 0 && (
          <Button
            size="sm"
            variant="ghost"
            className="-mr-2"
            loading={markRead.isPending && markRead.variables === "all"}
            onClick={() =>
              markRead.mutate("all", {
                onError: (error) => toast({ tone: "error", title: "Could not mark as read", description: describeError(error).message }),
              })
            }
          >
            Mark all as read
          </Button>
        )}
      </div>
      <div className="min-h-0 overflow-y-auto">
        <QueryView query={query} skeleton={<Skeleton className="m-4 h-40 rounded-md" />}>
          {(notifications) =>
            notifications.length === 0 ? (
              <EmptyState icon={BellOff} title="No notifications">
                Serious incidents, failures and approval requests appear here.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {notifications.slice(0, SHOWN).map((item) => (
                  <li key={item.id}>
                    <NotificationRow item={item} onSelect={() => select(item)} />
                  </li>
                ))}
              </ul>
            )
          }
        </QueryView>
      </div>
      <div className="shrink-0 border-t border-line p-2">
        <Button asChild variant="ghost" className="w-full">
          <Link href="/notifications" onNavigate={() => setOpen(false)}>
            Open the notifications page
          </Link>
        </Button>
      </div>
    </Popover>
  );
}

function NotificationRow({ item, onSelect }: { item: AppNotification; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="grid w-full grid-cols-[auto_1fr_auto] gap-x-2.5 px-4 py-2.5 text-left text-data -outline-offset-2 hover:bg-hover"
    >
      <span className="mt-0.75">
        <SeverityIcon severity={item.severity} />
      </span>
      <span className="grid min-w-0 gap-0.5">
        <span className={cn(!item.read && "font-medium")}>
          <span className="sr-only">
            {!item.read && "Unread. "}
            {severityLabel[item.severity]}:{" "}
          </span>
          {item.title}
        </span>
        <span className="text-caption text-secondary">{item.description}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted">
          {item.applicationId && <AppName id={item.applicationId} />}
          <RelativeTime iso={item.createdAt} />
        </span>
      </span>
      {!item.read && <span aria-hidden className="mt-1.5 size-2 rounded-full bg-accent" />}
    </button>
  );
}
