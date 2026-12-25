# Phase 4: live activity and incident investigation

This phase builds the daily work of the console: watching events, opening an
incident, finding out what happened, responding and closing the case. All of it
is simulated.

- [See it](#see-it)
- [Event or incident](#event-or-incident)
- [Where things are](#where-things-are)
- [The code, step by step](#the-code-step-by-step)
- [Follow one block through the code](#follow-one-block-through-the-code)
- [How it is tested](#how-it-is-tested)
- [Limits](#limits)

## See it

```bash
npm ci
npm run dev
```

Open <http://localhost:3000> and sign in with an account shown on the page.

Things to try:

- Open **Live Activity**. A simulated event arrives every few seconds. Press
  **Pause updates**, wait, then press **Show new events**.
- Combine filters, then refresh the page. They are part of the address, so they stay.
- Press **Investigate** on an event, and give a reason. You land on the new incident.
- Open **INC-1048** and review **Block IP address**. Watch it go from requested
  to confirmed.
- Open **INC-1046** and revoke all sessions of the account. You have to type the
  account id first.
- Open **INC-1044** and suspend the account. HomeBase never proved that it can
  do this, so it fails, and says so.
- Sign in as Priya Raman, an analyst. The same buttons now ask for an approval.
- Sign in as Tomás Oliveira, an auditor. Everything can be read, nothing changed.
- Resolve an incident, then find it in **Investigation History**.

## Event or incident

| | Event | Incident |
| --- | --- | --- |
| Is | One thing that happened | A case somebody handles |
| Comes from | An application | A rule, or a person who gives a reason |
| Can be changed | No, only notes are added | Status, investigator, notes |
| Page | Live Activity | Security Incidents |

## Where things are

| Place | Holds |
| --- | --- |
| `src/domain/incidents.ts` | The rules: which status needs a reason, which responses are possible |
| `src/features/activity/` | Live Activity: filters, status, table |
| `src/features/incidents/` | The list and the incident page |
| `src/features/investigations/` | Closed incidents |
| `src/features/records/` | The event panel, notes and related events, shared by several pages |
| `src/hooks/use-url-filters.ts` | Reads filters from the address and writes them back |
| `src/services/mock/records.ts` | Simulated events and incidents |
| `src/services/mock/responses.ts` | Simulated responses |

## The code, step by step

### 1. Filters live in the address

`useUrlFilters` reads the filters from the address and changes it without
loading the page again. A filtered list survives a refresh, and the dashboard
can link straight to one. `parseList` drops every value it does not know, so
nobody can put anything else into the page through a link.

The application and the time range are not in the address. They belong to the
whole console, and stay when you change pages.

### 2. Pause is a point in time

Pausing stores the time of the pause. The page then asks for events received up
to that moment, so sorting and paging still work while the list stands still. A
second question counts what arrived after it. Events are never lost, only the
display waits.

"Received" and "occurred" are two times. A late event can be older than the
pause and still be new.

If the service stops answering, the page says **Not updating**. It never claims
to be live when it is not.

### 3. From an event to an incident

`StartInvestigation` asks for a title, a severity and a reason. The service
creates the incident, attaches the event and assigns it to you. Your severity
does not change the severity of the event.

### 4. The incident page

The first thing below the title is the application the incident belongs to.
Acting on the wrong application is the mistake to prevent.

- **Description and detection**: what happened, why it matters, which rule saw it.
- **Evidence**: the events of this incident. Repeats share one line.
- **Timeline**: detections, the console, people, requests and confirmed results
  each have their own symbol.
- **Related activity**: events that share an address, an account or a session.
  Each says what it shares. The page says that this does not prove that the
  same person is behind them.

### 5. Which responses are offered

`responseOptions` looks at four things: what the incident is about, what the
application can do, what the member may do, and what was already requested. It
returns the options, with a reason for each one that is not available.

If no session is part of the incident, nobody can be signed out. The page says so
instead of showing a button that cannot work.

### 6. Before a response is sent

`ResponseDialog` shows the application, the exact target, what will happen, what
it does not solve, and whether it can be undone. Blocks, rate limits and
suspensions always have a time limit. Revoking every session of an account also
asks for the account id.

### 7. Status changes and two people at once

Starting work needs no reason. Containing, closing and reopening do. The reason
for closing becomes the finding in Investigation History.

Every incident has a version number. A dialog remembers the version it was
opened with and sends it along. If somebody changed the incident meanwhile, the
service refuses and asks to look again.

**Contained** records a judgement. It blocks nothing, and the dialog says that.

## Follow one block through the code

1. **You press Review** beside "Block IP address". `ResponsePanel` opens
   `ResponseDialog` with that option.
2. **You confirm** with a time limit and a reason.
   `network.createRestriction` checks the member, the application, the address
   and that the incident belongs to the same application.
3. **The status is Action requested.** The symbol is hollow. The incident says
   that nothing is confirmed yet.
4. **The simulated provider answers** a few seconds later. Only then does it say
   **Successfully enforced**, with a solid symbol.
5. **Every view agrees.** The timeline, the audit log, the notifications and the
   list of actions read the same records.
6. **The time limit ends**, and the block with it.

For an analyst, step 3 is **Awaiting approval**. Nothing is sent until somebody
else approves.

## How it is tested

`npm run check` runs the types, the lint rules, the tests and a production
build. New tests cover filters, pausing, related events, notes, opening and
escalating incidents, suspensions, time limits, and that a response can never
be filed under the incident of another application.

The result was also used in a real browser, from 1440 down to 320 pixels, in
both themes: filters, pause, investigation, block, revocation, approval, a
failing capability, status changes, history, all four roles, keyboard use,
names for screen readers, contrast and a failing service.

### Errors found and fixed on the way

| Found | Fixed |
| --- | --- |
| A response could be filed under the incident of another application | The service refuses it |
| The build failed, because the sign-in check needs the address before it is known | It reads the address when it needs it |
| Live Activity claimed to update while the service was failing | It says that it is not updating, and which figures are unknown |
| The event table did not show the category and the summary | Both are under the title |
| "Administrator notified" looked like the work of an investigator | The console has its own symbol in the timeline |

## Limits

- All events, incidents and responses are simulated. No account, session or
  firewall is touched.
- Records live in the open tab. **Reset demo data** in the Demo menu restores them.
- Restrictions are created here. Reviewing and removing them follows in Phase 5.
- Approvals are decided in the dashboard and in the record panels. The full
  queue follows in Phase 9.
- The browser tests are not part of this repository, because they need a
  package that has not been approved.
