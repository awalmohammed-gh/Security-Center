# Roadmap

Rexal Security Center is one console for watching many web applications, looking
into threats and responding to them. It is built in two stages.

- **Stage One, the frontend** (now). Every page works, on simulated data.
- **Stage Two, the backend** (not started). Work begins only when the owner says so.

## How a phase is finished

1. Build it in steps. After each step, find and fix every error before the next.
2. Run `npm run check`: types, lint, tests and a production build.
3. Use the result in a real browser: keyboard, both themes, desktop, tablet, phone.
4. Write a walkthrough of the code in `docs/`.
5. Report what was built, how it works, what is left and any concerns.

## Rules for every page

- The chosen application is always visible, and limits everything on the page.
- An event is something that happened. An incident is a case somebody handles.
- Requested is never shown as confirmed. Only the target system confirms.
- Every simulated action is labelled as a demonstration.
- No raw tokens, passwords, payment data or unsafe request content on screen.
- Every page has loading, empty, error and no-permission states.
- No buttons that do nothing, no empty links, no invented security score.

## Stage One

| Phase | Topic | State |
| --- | --- | --- |
| 1 | Project foundation and design system | Done, see [phase-1-foundation.md](phase-1-foundation.md) |
| 2 | Sign-in and application shell | Done, see [phase-2-sign-in-and-shell.md](phase-2-sign-in-and-shell.md) |
| 3 | Main dashboard | Done, see [phase-3-dashboard.md](phase-3-dashboard.md) |
| 4 | Live activity and incident investigation | Done, see [phase-4-activity-and-incidents.md](phase-4-activity-and-incidents.md) |
| 5 | Session and network protection | Next |
| 6 | Detection rules and automation | Planned |
| 7 | Applications and integrations | Planned |
| 8 | Analytics, reports and audit logs | Planned |
| 9 | Administration and settings | Planned |
| 10 | Polishing and testing | Planned |

### Phase 2: sign-in and application shell

- Sign-in page: email, password with show and hide, forgotten password, error
  area, security notice. Separate second-factor page with recovery option.
- States: signed out, second factor needed, signed in, session expired, no
  permission, service unavailable. Simulated, and labelled that way. No tokens
  are stored.
- Sidebar that collapses to icons with tooltips. Groups: Overview, Threat
  Management, Applications, Protection, Intelligence, Administration. The
  administrator's name, role, profile and sign-out are at the bottom.
- Application selector that sets the scope of the whole console.
- Top bar: title or breadcrumb, scope, global search, notifications, platform
  health, theme, profile menu.
- Phone: slide-out navigation. Tablet: collapsed sidebar.

### Phase 3: main dashboard

- "Security Overview" with application selector, time range, refresh and export.
- Figures that link to the records behind them: connected applications, security
  events, open incidents, blocked or challenged requests (confirmed only),
  revoked sessions, monitoring health.
- Activity chart for the last hour, 24 hours, 7 days, 30 days or a custom range.
- Severity breakdown, active incidents, recent activity, application health.
  Connected does not mean healthy.

### Phase 4: live activity and incident investigation

- Event table with start and pause, combined filters, removable filter chips and
  a details panel with sanitised request information and related events.
- Incident list with tabs All, Open, Investigating, Contained, Resolved and
  False Positive.
- Incident page: summary, evidence, timeline, affected resources, detection
  details, related activity, notes, assignment, status and response options.
- Related activity never claims to come from the same attacker.

### Phase 5: session and network protection

- Session management: figures, table, details, revoke one or all sessions of an
  account, with stronger confirmation for the wider action. Locations are
  approximate, never a confirmed place.
- Network controls: suspicious sources, active restrictions, exceptions and
  history. Blocks are time-limited by default and warn about shared addresses.

### Phase 6: detection rules and automation

- Coverage by category: available, enabled, disabled, not configured or
  unsupported by the application.
- Rule list and rule wizard: basics, scope, conditions, response, execution
  mode, review. Monitor Only is the default. Automatic needs extra safeguards.
- Try a rule against past events before saving it.
- History of automated responses, from proposed to confirmed or reverted.

### Phase 7: applications and integrations

- Application list, and a page per application: overview, events, incidents,
  sessions, detection rules, integrations, audit history, settings.
- Wizard to add an application: details, integration method, monitoring,
  response capabilities (configured is not verified), simulated connection test.
- Application health and integrations: delivery, last event, failures, what
  went wrong and what to do. Credentials stay masked.

### Phase 8: analytics, reports and audit logs

- Trends for events, incidents, rules, responses and integrations, with the
  average time to acknowledge, contain and resolve, compared to an earlier
  period.
- Reports with preview and export: daily summary, weekly incident review,
  monthly activity, application overview, incident report, response history,
  integration health.
- Audit log with filters and details. Nothing in it can be edited or deleted.

### Phase 9: administration and settings

- Notifications with preferences by severity, application and channel.
- Team and permissions: Platform Owner, Security Administrator, Security
  Analyst, Read-Only Auditor, each limited to chosen applications.
- Approval queue for high-impact actions. Nobody approves their own request.
- Settings: general, appearance, monitoring, incidents, notifications, security,
  data retention, integrations, profile.

### Phase 10: polishing and testing

- Consistency, accessibility, keyboard use, contrast, both themes, all screen
  sizes, dates, filters, permissions, demonstration labels, long lists.
- Every workflow tested from start to finish.

## Stage Two (only on the owner's instruction)

Application registry, authenticated event collection, analysis, incident
storage, real session and firewall integrations, a tamper-resistant audit log
and notifications. The server must enforce permissions and the separation of
applications itself. What the frontend hides is not protection.

The frontend is ready for it: a client that implements `SecurityCenterService`
in `src/services/contracts.ts` replaces the simulated one in
`src/services/index.ts`, and no page needs to change.
