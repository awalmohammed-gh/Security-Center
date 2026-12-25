import type { Metadata } from "next";
import { PlannedPage } from "@/features/planned/planned-page";

export const metadata: Metadata = { title: "IP and Network Controls" };

export default function Page() {
  return <PlannedPage path="/network" />;
}
