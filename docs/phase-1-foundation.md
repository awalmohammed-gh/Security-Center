# Phase 1: project foundation

This phase builds the parts that every later page is made of: the rules of the
domain, a simulated security service, the design system and a page to review
them on. It has no console pages yet. They start in Phase 2.

- [See it](#see-it)
- [The idea in one picture](#the-idea-in-one-picture)
- [Where things are](#where-things-are)
- [The code, layer by layer](#the-code-layer-by-layer)
- [Follow one click through the code](#follow-one-click-through-the-code)
- [How it is tested](#how-it-is-tested)
- [Packages](#packages)
- [Limits](#limits)

## See it

```bash
npm ci
npm run dev
```

Open <http://localhost:3000/design-system>, the review page. Since Phase 2 it asks
you to sign in first, with an account shown on the page.
Things to try there:

- Open a session, revoke it, and watch the request become a confirmed result.
- **Act as** another team member. The auditor has no revoke button, the analyst
  has to ask for approval, and Jonas Weber sees GreenFarm only.
- Run a **scenario** and see the figures, chart and tables change together.
- Choose a **simulated failure** to see how old data is marked, and how data
  disappears when access is refused.
- Switch theme and density, use only the keyboard, or open it on a phone.

## The idea in one picture

```text
  Page and components     what the administrator sees
          │
  Hooks                   load data, react to changes, know the permissions
          │
  Service contract        the list of everything the console may ask for
          │
  Simulated service       answers from demo records in the browser (Stage One)
  HTTP client             answers from the real backend (Stage Two)

  Domain                  types and rules that all layers share
```

Each layer only knows the one below it. A component never knows that the data
is simulated, so the real backend can take over by replacing one layer.

## Where things are

| Folder | Holds |
| --- | --- |
| `src/domain` | Types, labels, permissions and response rules. No React, no data. |
| `src/services` | The contract, its errors, and the simulated service in `mock/`. |
| `src/hooks` | Loading data, permissions, tables, clock, focus. |
| `src/state` | What the browser remembers: look, chosen application, messages. |
| `src/lib` | Small helpers for dates, numbers and class names. |
| `src/validation` | Input rules, shared by forms and services. |
| `src/components/ui` | Buttons, fields, dialogs, tables. Know nothing about security. |
| `src/components/security` | Severity, status, scope, timeline, action progress. |
| `src/components/charts` | Activity chart, severity breakdown, ranked bars. |
| `src/features` | One folder per page. For now only the review page. |
| `src/app` | Next.js routes, layout, error pages and `globals.css`. |

## The code, layer by layer

### 1. Domain: the vocabulary and the rules

`src/domain/types.ts` describes every record: application, event, incident,
session, restriction, response action, rule, audit record, team member. Two
decisions matter most:

- Every record that belongs to an application carries an `applicationId`. That
  is what keeps GreenFarm and Dwadie apart.
- The possible values are lists, not free text. A new status that nobody gave a
  label or a colour is an error before the code even runs.

`src/domain/permissions.ts` answers "may this person do that, there?". A role
gives permissions, and the member's scope says for which applications:

```ts
export function can(member, permission, applicationId) {
  if (member.status !== "active") return false;
  if (!ROLE_PERMISSIONS[member.role].includes(permission)) return false;
  return applicationId === undefined || hasApplicationAccess(member, applicationId);
}
```

`src/domain/responses.ts` holds the rules for acting: which capability an
application needs, when a second person must approve, and that nobody may approve
their own request. `src/domain/catalog.ts` lists the event types and
`src/domain/signals.ts` what a detection rule can count. An application can only
produce events for the areas it reports, so the console never claims to watch
something it cannot see.

### 2. Service: the contract and the simulated backend

`src/services/contracts.ts` is the agreement between the console and whatever
provides the data. It lists every question (`events.list`) and every action
(`sessions.revoke`), and four rules for whoever implements it: throw only known
errors, return copies, enforce permissions itself, and never report an action as
enforced before the target confirms it.

`src/services/index.ts` is the only place that chooses the implementation:

```ts
const create = (): Services => createMockServices({ storage: sessionSnapshotStorage });
```

Stage Two changes this line, and no page has to change.

`src/services/mock` plays the server. It is strict on purpose, so that the pages
are built against realistic behaviour:

- **`context.ts`** gives every request a short delay, checks who is asking,
  and copies the answer. `inScope` refuses an application the member may not
  see, and "all" means *all that this member may see*. A record outside the
  scope looks the same as one that does not exist.
- **`response-engine.ts`** moves an action through its life cycle:

  ```text
  awaiting approval → approved → requested → processing → enforced or failed
  ```

  The session only becomes "revoked" in `confirm()`, when the simulated
  application answers. If it fails, `releaseTargets()` puts everything back. Each
  step writes to the audit log and the incident timeline.
- **`database.ts`** and the `seed-*.ts` files create the demo records: five
  applications with different abilities and problems, two months of events,
  incidents with evidence, sessions and rules. The numbers on screen are counted
  from these records, never typed in.
- **`scenarios.ts`** adds the six scenarios, such as repeated sign-in failures
  or a compromised session.
- **`storage.ts`** keeps your changes until the browser tab is closed.

All of it is fictional: `.example` addresses, and IP ranges reserved for
documentation. No request leaves the browser.

### 3. Hooks: from the service to the page

`src/hooks/queries.ts` lists every read in one place. A page says what it needs:

```ts
const sessions = useQuery(queries.sessions(scope));
```

Each query names the kinds of records it depends on, its *topics*. When the
service announces that sessions changed, `followChanges` in `query-client.ts`
reloads exactly the queries that depend on sessions. That is why the figures, the
chart and the table always agree after an action.

One rule protects the separation of applications. While a filter loads, the old
rows stay visible so the page does not flicker. But never across applications:

```ts
placeholderData: (previous, query) => (query?.meta?.scope === scope ? previous : undefined),
```

Without this line, the rows of Dwadie could appear under the name GreenFarm for a
moment. A test guards it.

`usePermissions()` tells a page what the member may do. Until the member is
known, the answer to everything is no.

### 4. State: what the browser remembers

- **`preferences.ts`**: theme, density and sidebar, kept on this device.
- **`workspace.ts`**: the chosen application and time range, kept per tab. Two
  tabs can watch two applications without disturbing each other.
- **`toasts.ts`**: short messages. `pending` is for requests, `success` only for
  confirmed results.

None of them holds passwords or tokens.

`preferences-script.ts` is a tiny script that runs before the page is drawn. It
applies the saved theme, so people who use the light theme never see a dark flash.

### 5. Design system: colour, text and shape

`src/app/globals.css` defines the design tokens: names such as `surface`, `ink`,
`accent` or `crit`. Components use only these names, and Tailwind's own colours
are switched off, so a colour outside the system cannot slip in. Dark and light
each have their own values. The light theme is designed, not inverted.

Colours have fixed meanings: blue for actions and selection, green only for
confirmed results, amber for attention, red for critical severity and destructive
actions, violet for demonstration marks and analytics.

**Hollow is asked, solid is confirmed.** This is the rule that makes the console
honest. `src/components/security/status.tsx` draws every status with one set of
shapes:

| Shape | Meaning |
| --- | --- |
| Dashed ring | Waiting for a person |
| Ring | Observed or requested, nothing confirmed |
| Half-filled ring | Under way |
| Solid with a tick | Confirmed by the application or provider |
| Solid with a cross | Failed, the target is unchanged |
| Ring with a dash | Over: expired, undone or declined |

A block that was only requested can never look like one that works. The shape
carries the meaning and the colour repeats it, so it also works with colour
blindness.

### 6. Components

**`ui/button.tsx`**: a button that cannot be used takes a `disabledReason`. It
stays reachable with the keyboard and explains itself, instead of being grey and
silent.

**`ui/dialog.tsx`** has three kinds of window. `Dialog` is the general one.
`ConfirmDialog` is for actions with consequences: it always shows what the action
applies to, what will happen, whether it can be undone, and asks for a reason that
goes into the audit log. Wider actions also ask you to type a phrase. `Sheet`
shows details beside a list, so you can go through several records in a row.
When any of them closes, the keyboard focus returns to where it was.

**`ui/data-table.tsx`** is a table on wide screens and a list of records on
phones. It reacts to its own width, not to the window, so it also fits beside a
panel. Screen readers hear a table in both cases.

**`ui/states.tsx`** decides what one request shows. Every page uses it, so these
states cannot be forgotten:

| Situation | What appears |
| --- | --- |
| First load | Placeholders with the size of the content |
| Failed, nothing loaded yet | What happened, what to do, and Retry if that can help |
| Failed, older data on screen | The data stays, marked "Not updated since 14:32" |
| Access refused | The data is removed |

**`security/application.tsx`** contains `AppliesTo`, the block that names the
application and the target in every response window.

**`charts/`**: every chart can also be shown as a table. The four series colours
were calculated, not guessed: any two can touch and still be told apart with the
common forms of colour blindness, in both themes.

### 7. The app around it

`src/app/layout.tsx` loads the fonts from this project instead of a font service,
so opening the console contacts nobody else. It also tells search engines to stay
away. `error.tsx`, `global-error.tsx` and `not-found.tsx` are the pages for when
something breaks. They never show internal details.

## Follow one click through the code

What happens when you revoke a session on the review page
(`src/features/design-system/response.tsx`, and since Phase 2
`src/features/sessions/session-sheet.tsx`):

1. **You open a row.** `DataTable` calls `onOpen`, and `SessionSheet` loads that
   session with `queries.session(id)`.
2. **The button appears, or not.** `usePermissions().authority(...)` returns
   `execute`, `request` or `none`. That decides between "Revoke session", "Ask to
   revoke session" and no button at all.
3. **You confirm.** `ConfirmDialog` checks the reason with the same rule the
   service uses, then sends the application, the session and the version you were
   looking at.
4. **The service checks everything again.** Does the session belong to that
   application? May this person do it? Is it supported? Did somebody else change
   it in the meantime? Any "no" is explained in the dialog, and nothing changes.
5. **The action is requested.** The session shows "Revocation pending", with a
   half-filled ring. Nothing claims that it worked.
6. **The simulated application answers.** Only now does the session become
   "Revoked" with a solid tick. An event, an audit record and, for incidents, a
   timeline entry are written.
7. **Every view updates by itself**, because the service announced which topics
   changed.

To see the other ending, press **Make it fail** first.

## How it is tested

```bash
npm run check
```

This runs the types, the lint rules, 81 tests and a production build. The tests
concentrate on what must never go wrong:

- a GreenFarm administrator cannot read or change anything in Dwadie
- nobody approves their own request
- a requested action is not counted as confirmed
- a failed action leaves its target as it was
- the figures, the chart and the lists agree with each other
- no demo record uses an address or domain that belongs to somebody

The review page was also checked in a real browser, in both themes, at widths of
320, 390, 820, 1440 and 1920 pixels: the main workflows with mouse, touch and
keyboard, focus after closing windows, the error pages, names for screen readers
and text contrast. The lowest contrast measured on the page is 4.97:1. The
guideline asks for 4.5:1.

These browser checks are not part of the repository yet. That would need a test
tool as a new package, which is a decision for the owner.

## Packages

All come from the official npm registry. New ones need the owner's approval.

| Package | What it does here | Licence |
| --- | --- | --- |
| `next`, `react`, `react-dom` | The application framework | MIT |
| `typescript` | Finds mistakes before the code runs | Apache-2.0 |
| `tailwindcss`, `@tailwindcss/turbopack` | Styling with our design tokens | MIT |
| `lucide-react` | Icons | ISC |
| `radix-ui` | Behaviour of menus, dialogs and tooltips, including keyboard and screen readers. The look is ours. | MIT |
| `recharts` | Charts | MIT |
| `@tanstack/react-query` | Loading, refreshing and caching data | MIT |
| `zustand` | Remembers theme, scope and messages | MIT |
| `zod` | Checks input | MIT |
| `clsx`, `tailwind-merge` | Combine class names | MIT |
| `@fontsource-variable/ibm-plex-sans`, `@fontsource/ibm-plex-mono` | Font files, served by us | OFL-1.1 |
| `eslint`, `eslint-config-next`, `vitest` | Code rules and tests, development only | MIT |

## Limits

- Nothing here protects an application. All data and all results are simulated.
- Permissions in the browser decide what is shown. Real protection needs the
  server to repeat every check, in Stage Two.
- The simulated service can be inspected and changed by whoever has the page
  open. That is fine for demo data, and the reason why no real data may be added.
- The page that shows a total failure of the console is always dark, because it
  must work without the saved theme.
