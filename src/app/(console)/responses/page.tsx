import type { Metadata } from "next";
import { PlannedPage } from "@/features/planned/planned-page";

export const metadata: Metadata = { title: "Automated Responses" };

export default function Page() {
  return <PlannedPage path="/responses" />;
}
