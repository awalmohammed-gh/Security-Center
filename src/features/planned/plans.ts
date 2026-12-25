interface Plan {
  phase: number;
  description: string;
  offers: string[];
}

/** Pages that are not built yet. Each entry goes away when its page arrives. */
export const PLANS: Record<string, Plan> = {
  "/dashboard": {
    phase: 3,
    description:
      "Monitor security events, investigate threats, and manage protection across your connected applications.",
    offers: [
      "Figures that lead to the records behind them",
      "Activity over the last hour, day, week, month or a custom period",
      "Open incidents by severity, and the ones that need attention first",
      "Which applications report, and which have stopped",
    ],
  },
  "/activity": {
    phase: 4,
    description: "Every security event that your applications report, as it arrives.",
    offers: [
      "A table of events that can be paused",
      "Filters for application, category, severity, outcome, address and account",
      "Details of each event, with request information made safe to display",
    ],
  },
  "/incidents": {
    phase: 4,
    description: "Cases that somebody handles. One incident can hold many events.",
    offers: [
      "Lists by status, from open to resolved or false positive",
      "A page per incident with evidence, timeline, notes and affected accounts",
      "Response options, limited to what the application supports",
    ],
  },
  "/detection": {
    phase: 6,
    description: "What is being looked for in each application, and what is not.",
    offers: [
      "Coverage by category: available, enabled, disabled, not configured or unsupported",
      "The conditions of every rule, and the events it matched",
    ],
  },
  "/investigations": {
    phase: 4,
    description: "Closed incidents, with what was found and done.",
    offers: ["Search in past investigations", "Findings, responses and notes of each case"],
  },
  "/applications": {
    phase: 7,
    description: "The applications this console watches, each kept apart from the others.",
    offers: [
      "All applications with their monitoring status and response options",
      "A page per application with its events, incidents, sessions and settings",
      "A guide for adding an application",
    ],
  },
  "/health": {
    phase: 7,
    description: "Whether events arrive as expected. A healthy connection does not mean a secure application.",
    offers: ["Time since the last event, and failed deliveries", "What went wrong, and what to do about it"],
  },
  "/integrations": {
    phase: 7,
    description: "The connections that deliver events and carry out responses.",
    offers: [
      "Status, required permissions and last failure of each connection",
      "Masked credentials, and a way to replace them",
    ],
  },
  "/sessions": {
    phase: 5,
    description:
      "Review connected application sessions and revoke access when suspicious activity is identified.",
    offers: [
      "Sessions reported by applications that support it",
      "Ending one session, or all sessions of an account",
      "Results that count only once the application confirms them",
    ],
  },
  "/network": {
    phase: 5,
    description: "Suspicious addresses, and the restrictions placed on them.",
    offers: [
      "Addresses with their requests, detections and incidents",
      "Time-limited blocks, with a warning about shared addresses",
      "Active restrictions, exceptions and past actions",
    ],
  },
  "/rules": {
    phase: 6,
    description: "The rules that turn events into incidents and responses.",
    offers: [
      "A guide for creating rules, which only monitor unless you decide otherwise",
      "Trying a rule on past events before saving it",
    ],
  },
  "/responses": {
    phase: 6,
    description: "What rules proposed or did, and how it ended.",
    offers: ["Every response from proposal to confirmed result", "Requests that wait for approval"],
  },
  "/analytics": {
    phase: 8,
    description: "How events, incidents and responses develop over time.",
    offers: [
      "Trends compared with an earlier period",
      "Time to acknowledge, contain and resolve incidents",
      "The share of each application",
    ],
  },
  "/audit": {
    phase: 8,
    description: "Who did what in this console, and with which result.",
    offers: ["Filters for person, action, application and time", "Records that nobody can edit or delete here"],
  },
  "/reports": {
    phase: 8,
    description: "Summaries for people who do not work in the console.",
    offers: ["Daily, weekly and monthly templates", "A preview before exporting"],
  },
  "/notifications": {
    phase: 9,
    description: "Everything that asked for attention. The latest are already behind the bell in the top bar.",
    offers: ["The full list, grouped by day", "Which notifications you receive, by severity and application"],
  },
  "/team": {
    phase: 9,
    description: "Who may use this console, for which applications, and what they may do.",
    offers: ["Members with their role and applications", "Requests that need a second person"],
  },
  "/settings": {
    phase: 9,
    description: "How this console looks and works. The theme can already be changed in the top bar.",
    offers: ["Appearance, monitoring and incident preferences", "Your profile, second factor and signed-in devices"],
  },
};
