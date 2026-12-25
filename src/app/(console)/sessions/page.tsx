import type { Metadata } from "next";
import { PlannedPage } from "@/features/planned/planned-page";

export const metadata: Metadata = { title: "Session Management" };

export default function Page() {
  return <PlannedPage path="/sessions" />;
}
