import { AuthGate } from "@/features/auth/auth-gate";

export default function DesignSystemLayout({ children }: LayoutProps<"/design-system">) {
  return <AuthGate needs="signed_in">{children}</AuthGate>;
}
