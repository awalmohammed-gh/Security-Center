# Phase 3: main dashboard

This phase builds the first page after signing in. It answers four questions:
what needs me now, how much is happening, which incidents are open, and can I
trust the data. All of it is simulated.

- [See it](#see-it)
- [The page, in one picture](#the-page-in-one-picture)
- [Where things are](#where-things-are)
- [The code, step by step](#the-code-step-by-step)
- [Follow one refresh through the code](#follow-one-refresh-through-the-code)
- [How it is tested](#how-it-is-tested)
- [Limits](#limits)

## See it

```bash
npm ci
npm run dev
```

Open <http://localhost:3000> and sign in with an account shown on the page.

Things to try:

- Change the time range, also to a custom one. The figures, the chart and the
  recent activity follow. Open incidents do not: they are open right now.
- Choose **Dwadie** in the sidebar. No other application appears on the page.
- Choose **Orbit CRM**, which is not set up. The page warns that its zeros do
  not mean that nothing happened.
- Press the refresh button. A few simulated events arrive.
- Choose **Export report** and open the file in a spreadsheet.
- Press **Review request**, approve it, and watch the reminder go away.
- Open **Demo** and choose **Event data unavailable**, then refresh.

## The page, in one picture

```text
  title                         updated · refresh · time range · export
  ┌ needs attention: requests for you, applications that went silent ─┐
  ├ six key figures, each one leads to its page ──────────────────────┤
  ├ activity over time ─────────────────────┬ open incidents, severity┤
  ├ active incidents ───────────────────────┼ application health ─────┤
  └ recent activity ──────────────────────────────────────────────────┘
```

## Where things are

| Place | Holds |
| --- | --- |
| `src/app/(console)/dashboard/page.tsx` | The address and the title. Nothing else. |
| `src/features/dashboard/dashboard-view.tsx` | Puts the parts together. |
| `src/features/dashboard/*.tsx` | One file per part of the page. |
| `src/features/dashboard/group-events.ts` | Joins repeated events. |
| `src/services/mock/analytics.ts` | Counts the figures and builds the exports. |
| `src/lib/csv.ts`, `src/lib/download.ts` | Make a safe file and save it. |

## The code, step by step

### 1. The page loads its parts separately

`DashboardView` reads the chosen application and time range with `useScope`.
Each part asks for its own data and shows its own loading, empty and error
state. If one request fails, the rest of the page stays useful.

The figures and the severity panel share one request, so they cannot disagree.
The figures and the chart are asked again every minute, because "last 24 hours"
moves on even when nothing else happens.

### 2. What needs attention

`Attention` shows two things only:

- requests that **this** member may decide. `canDecide` is the same rule the
  service applies, so nobody is reminded of a request they cannot approve;
- applications that send nothing. Their silence makes the figures incomplete.

If there is nothing to say, the box is not there.

### 3. The key figures

| Figure | What it counts |
| --- | --- |
| Connected applications | Those with a working connection, out of all registered |
| Security events | Events in the time range, compared with the period before |
| Open incidents | Open or under investigation, right now |
| Blocked or challenged | Requests whose outcome was reported as blocked, challenged or rate limited |
| Revoked sessions | Revocations the application confirmed |
| Monitoring health | Connected applications that report without problems |

Connected and healthy are two figures on purpose. A delayed application is
connected, but its data is late. If there is no full earlier period, there is no
comparison. There is no overall security score, because nothing could justify it.

### 4. Incidents and health

`ActiveIncidents` sorts by severity, then by latest activity, and shows six.
`ApplicationHealth` shows how well each application reports. Its description
says that this is not a measure of security. Both open the record panels from
Phase 2.

### 5. Recent activity

A password-guessing attempt creates dozens of equal events. `groupRepeats` joins
events that follow each other directly and agree in type, application, severity,
outcome, source and account. The **Count** column says how many. Only then is the
list cut to eight lines. It loads the latest 200 events, so a longer series is
counted up to there.

Events below medium severity are left out until you choose **All**.

### 6. Exports

`analytics.export` belongs to the service, not to the page, for three reasons:
the permission is checked there, the export is written to the audit log, and the
file can only hold what the member may see.

`toCsv` turns the table into text. Spreadsheets run text that starts with `=`,
`+`, `-` or `@` as a formula, and an attacker can choose some of that text. An
apostrophe in front makes it plain text. The browser saves the file itself, so
nothing is uploaded. The file name starts with `rexal-demo`, and every row says
`Simulated`.

## Follow one refresh through the code

1. **You press refresh.** `RefreshButton` checks whether this is the demo.
2. **`demo.receiveEvents()`** adds one to five ordinary events of the last
   minute, only for applications that report. It never creates an incident.
3. **`refetchQueries`** asks again for everything that is on the page.
4. **Old data stays** while the new data loads, so nothing jumps.
5. **The time beside the button changes,** and a message says how many simulated
   events arrived.

If the service fails, no events are added. The parts keep their last data and
say how old it is.

## How it is tested

`npm run check` runs the types, the lint rules, the tests and a production
build. New tests cover:

- exports: equal to the figures on the page, limited to the scope and the
  member's applications, marked as simulated, and kept in the audit log;
- the file format, including text that tries to become a formula;
- the refresh: only new events, only from applications that report;
- joined events: never across applications, sources, accounts or outcomes.

The result was also used in a real browser, from 1920 down to 320 pixels, in
both themes: figures, time ranges, scopes, exports, approval, keyboard use,
names for screen readers, contrast, an empty application and a failing service.

### Errors found and fixed on the way

| Found | Fixed |
| --- | --- |
| One attack filled the whole list of recent activity | Repeats share one line with a count |
| Short panels left large gaps under them | Both columns stack on their own |
| Failed key figures had no frame | The error has the same frame as the figures |
| An export by a limited member was labelled "All applications" | It names the applications they can see |
| Going back up with Tab left the focused link under the top bar, on every page | The browser now keeps that space free |
| "Why it was raised" did not say why, for failed sign-ins | It gives the number, the time and the source |

## Limits

- All data is simulated. Refresh invents its events, and says so.
- The figures link to pages of later phases. Until those are built, they show
  what is planned. The chosen filter is already part of the address.
- Exports are plain tables. Designed reports follow in Phase 8.
- The browser tests are not part of this repository, because they need a
  package that has not been approved.
