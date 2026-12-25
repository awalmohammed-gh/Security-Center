import { useQueryClient } from "@tanstack/react-query";
import { queries, useServiceMutation } from "@/hooks/queries";
import type { SecurityCenterService, SignedOutReason, SignInSession } from "@/services/contracts";

/** Runs one step of the sign-in. The gate then leads to the page of the new state. */
export function useAuthStep<Input>(
  run: (auth: SecurityCenterService["auth"], input: Input) => Promise<SignInSession>,
) {
  const client = useQueryClient();
  return useServiceMutation(async (service, input: Input) => {
    const session = await run(service.auth, input);
    client.setQueryData(queries.signIn().queryKey, session);
  });
}

/** Does not ask the service for the new state: leaving has to work during an outage, too. */
export const useSignOut = (reason?: SignedOutReason) =>
  useAuthStep<void>(async (auth) => {
    await auth.signOut();
    return { status: "signed_out", reason };
  });
