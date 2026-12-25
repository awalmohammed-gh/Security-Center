import type { Metadata } from "next";
import { Suspense } from "react";
import { IncidentSkeleton, IncidentView } from "@/features/incidents/incident-view";

export const metadata: Metadata = { title: "Incident Investigation" };

export default function Page({ params }: PageProps<"/incidents/[id]">) {
  return (
    // The id is only known once somebody asks for the page. The frame around it is prepared in advance.
    <Suspense fallback={<IncidentSkeleton />}>
      {params.then(({ id }) => (
        <IncidentView id={decodeURIComponent(id).toUpperCase()} />
      ))}
    </Suspense>
  );
}
