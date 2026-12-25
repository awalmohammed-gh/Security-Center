import type { Metadata } from "next";
import { Suspense } from "react";
import { InvestigationsView } from "@/features/investigations/investigations-view";

export const metadata: Metadata = { title: "Investigation History" };

export default function Page() {
  return (
    // The filters come from the address, which is only known in the browser.
    <Suspense>
      <InvestigationsView />
    </Suspense>
  );
}
