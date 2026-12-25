import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";

interface AuthFrameProps {
  title: string;
  description: ReactNode;
  /** Help for the demonstration, kept outside the real form. */
  demo?: ReactNode;
  children: ReactNode;
}

/** The quiet layout that both sign-in steps share. */
export function AuthFrame({ title, description, demo, children }: AuthFrameProps) {
  return (
    <div className="grid min-h-dvh grid-rows-[1fr_auto]">
      <main className="mx-auto grid w-full max-w-104 grid-cols-1 content-center gap-6 px-4 py-10">
        <Logo />
        <div className="grid gap-5 rounded-lg border border-line bg-surface p-5 sm:p-6">
          <header className="grid gap-1">
            <h1 className="text-page">{title}</h1>
            <p className="text-data text-secondary">{description}</p>
          </header>
          {children}
        </div>
        {demo}
      </main>
      <footer className="border-t border-line px-4 py-4 text-center text-caption text-muted">
        For authorized administrators only. Sign-ins and failed attempts are kept in the audit log.
      </footer>
    </div>
  );
}
