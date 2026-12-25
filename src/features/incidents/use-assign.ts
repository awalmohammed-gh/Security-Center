import type { Incident } from "@/domain/types";
import { useServiceMutation } from "@/hooks/queries";
import { describeError } from "@/services/errors";
import { toast } from "@/state/toasts";

/** Gives an incident to a member, or to nobody, and says how it went. */
export function useAssign() {
  const { mutate, isPending } = useServiceMutation(
    (service, input: { id: string; memberId: string | null; expectedVersion: number }) =>
      service.incidents.assign(input),
  );
  const assign = ({ id, version }: Incident, member: { id: string; name: string } | null) =>
    mutate(
      { id, memberId: member?.id ?? null, expectedVersion: version },
      {
        onSuccess: () =>
          toast({ tone: "success", title: member ? `${id} assigned to ${member.name}` : `${id} is no longer assigned` }),
        onError: (error) => {
          const { title, message } = describeError(error);
          toast({ tone: "error", title, description: message });
        },
      },
    );
  return { assign, isPending };
}
