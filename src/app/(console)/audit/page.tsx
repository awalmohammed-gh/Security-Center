import type { Metadata } from "next";
import { PlannedPage } from "@/features/planned/planned-page";

export const metadata: Metadata = { title: "Audit Logs" };

export default function Page() {
  return <PlannedPage path="/audit" />;
}
