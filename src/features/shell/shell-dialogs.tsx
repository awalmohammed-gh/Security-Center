"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, Minus, TimerOff } from "lucide-react";
import Link from "next/link";
import { AppName } from "@/components/security/application";
import { Button } from "@/components/ui/button";
import { Avatar, Properties } from "@/components/ui/details";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { Timestamp } from "@/components/ui/text";
import { permissionLabel, roleLabel } from "@/domain/labels";
import { PERMISSIONS } from "@/domain/permissions";
import { DemoControls, ResetDemoButton } from "@/features/demo/demo-controls";
import { queries, usePermissions } from "@/hooks/queries";
import { useDemo } from "@/hooks/use-demo";
import { useShell } from "@/state/shell";
import { SearchDialog } from "./search-dialog";

export function ShellDialogs() {
  const { dialog, closeDialog } = useShell();
  const onOpenChange = (open: boolean) => !open && closeDialog();
  return (
    <>
      <SearchDialog open={dialog === "search"} onOpenChange={onOpenChange} />
      <Dialog
        open={dialog === "profile"}
        onOpenChange={onOpenChange}
        title="Profile and access"
        description="What your role lets you do. A Platform Owner can change it."
      >
        <Profile />
      </Dialog>
      <DemoDialog open={dialog === "demo"} onOpenChange={onOpenChange} />
    </>
  );
}

function Profile() {
  const { member, can } = usePermissions();
  const { data: session } = useQuery(queries.signIn());
  if (!member || session?.status !== "signed_in") return null;
  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-3">
        <Avatar name={member.name} className="size-10" />
        <div className="grid min-w-0">
          <span className="font-medium">{member.name}</span>
          <span className="truncate text-data text-secondary">{member.email}</span>
        </div>
      </div>
      <Properties
        items={[
          ["Role", roleLabel[member.role]],
          [
            "Applications",
            member.applicationScope === "all" ? (
              "All, including new ones"
            ) : (
              <span key="v" className="flex flex-wrap gap-x-4 gap-y-1">
                {member.applicationScope.map((id) => (
                  <AppName key={id} id={id} />
                ))}
              </span>
            ),
          ],
          ["Signed in", <Timestamp key="v" iso={session.signedInAt} />],
          ["Sign-in ends", <Timestamp key="v" iso={session.expiresAt} />],
        ]}
      />
      <section className="grid gap-2">
        <h3 className="text-panel">Permissions</h3>
        <ul className="grid gap-x-4 gap-y-1.5 text-data sm:grid-cols-2">
          {PERMISSIONS.map((permission) => {
            const allowed = can(permission);
            const Icon = allowed ? Check : Minus;
            return (
              <li key={permission} className={allowed ? "flex gap-2" : "flex gap-2 text-muted"}>
                <Icon className={allowed ? "mt-0.5 size-4 shrink-0 text-ok" : "mt-0.5 size-4 shrink-0"} aria-hidden />
                <span>
                  {permissionLabel[permission]}
                  {!allowed && <span className="sr-only">: not allowed</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      <Notice tone="demo" title="Simulated account">
        Password, second factor and signed-in devices are planned for Phase 9.
      </Notice>
    </div>
  );
}

function DemoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const demo = useDemo();
  if (!demo) return null;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      wide
      title="Demonstration controls"
      description="Everything in the console reacts to these. Nothing leaves this browser tab."
      footer={
        <>
          <Button variant="ghost" asChild className="mr-auto">
            <Link href="/design-system" onNavigate={() => onOpenChange(false)}>
              Design system
            </Link>
          </Button>
          <Button size="sm" variant="outline" icon={TimerOff} onClick={demo.expireSignIn}>
            Expire my sign-in
          </Button>
          <ResetDemoButton />
        </>
      }
    >
      <DemoControls />
    </Dialog>
  );
}
