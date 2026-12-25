import type { Metadata } from "next";
import { PlannedPage } from "@/features/planned/planned-page";

export const metadata: Metadata = { title: "Notifications" };

export default function Page() {
  return <PlannedPage path="/notifications" />;
}
