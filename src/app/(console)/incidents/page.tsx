import type { Metadata } from "next";
import { Suspense } from "react";
import { IncidentsView } from "@/features/incidents/incidents-view";

export const metadata: Metadata = { title: "Security Incidents" };

export default function Page() {
  return (
    // The filters come from the address, which is only known in the browser.
    <Suspense>
      <IncidentsView />
    </Suspense>
  );
}
