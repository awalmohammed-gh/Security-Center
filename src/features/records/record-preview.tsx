"use client";

import { SessionSheet } from "@/features/sessions/session-sheet";
import { usePreview } from "@/state/preview";
import { AccountSheet } from "./account-sheet";
import { ActionSheet } from "./action-sheet";
import { ApplicationSheet } from "./application-sheet";
import { EventSheet } from "./event-sheet";
import { IncidentSheet } from "./incident-sheet";

/** Shows the record picked in search or in a notification, beside the current page. */
export function RecordPreview() {
  const { record, close } = usePreview();
  if (!record) return null;
  const { kind, id, applicationId } = record;
  switch (kind) {
    case "session":
      return <SessionSheet id={id} onClose={close} />;
    case "incident":
      return <IncidentSheet id={id} onClose={close} />;
    case "event":
      return <EventSheet id={id} onClose={close} />;
    case "application":
      return <ApplicationSheet id={id} onClose={close} />;
    case "action":
      return <ActionSheet id={id} onClose={close} />;
    case "account":
      return <AccountSheet id={id} applicationId={applicationId} onClose={close} />;
  }
}

export interface RecordSheetProps {
  id: string;
  onClose: () => void;
}
