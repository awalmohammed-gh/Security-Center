import { Notice } from "@/components/ui/notice";
import { describeError } from "@/services/errors";

/** Why a step failed. Says no more than the visitor needs to know. */
export function AuthProblem({ error }: { error: unknown }) {
  const { title, message, guidance, error: known } = describeError(error);
  if (known.code === "validation") return <Notice tone="error" live title={message} />;
  if (known.code === "unavailable") {
    return (
      <Notice tone="error" live title="Sign-in is unavailable right now">
        {message} Try again in a few minutes.
      </Notice>
    );
  }
  return (
    <Notice tone={known.code === "forbidden" ? "locked" : "warning"} live title={title}>
      {message} {known.code === "forbidden" || known.code === "rate_limited" ? "" : guidance}
    </Notice>
  );
}
