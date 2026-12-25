import type { Metadata } from "next";
import { PlannedPage } from "@/features/planned/planned-page";

export const metadata: Metadata = { title: "Investigation History" };

export default function Page() {
  return <PlannedPage path="/investigations" />;
}
