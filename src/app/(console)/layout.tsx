import { AuthGate } from "@/features/auth/auth-gate";
import { ConsoleShell } from "@/features/shell/console-shell";

export default function ConsoleLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthGate needs="signed_in">
      <ConsoleShell>{children}</ConsoleShell>
    </AuthGate>
  );
}
