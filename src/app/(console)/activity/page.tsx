import type { Metadata } from "next";
import { Suspense } from "react";
import { ActivityView } from "@/features/activity/activity-view";

export const metadata: Metadata = { title: "Live Activity" };

export default function Page() {
  return (
    // The filters come from the address, which is only known in the browser.
    <Suspense>
      <ActivityView />
    </Suspense>
  );
}
