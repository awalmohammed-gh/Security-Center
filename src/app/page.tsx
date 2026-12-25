import { redirect } from "next/navigation";

/** Phase 2 points this at the dashboard, or at sign-in. */
export default function Home() {
  redirect("/design-system");
}
