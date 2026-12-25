import type { Metadata } from "next";
import { MfaView } from "@/features/auth/mfa-view";

export const metadata: Metadata = { title: "Confirm it is you" };

export default function Page() {
  return <MfaView />;
}
