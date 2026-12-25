import type { ReactNode } from "react";

/** A titled part of a details panel. */
export function SheetSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2 border-t border-line pt-4">
      <h3 className="text-panel">{title}</h3>
      {children}
    </section>
  );
}
