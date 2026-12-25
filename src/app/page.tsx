import { redirect } from "next/navigation";
import { START_PAGE } from "@/lib/return-path";

/** The dashboard leads to the sign-in by itself when nobody is signed in. */
export default function Home() {
  redirect(START_PAGE);
}
