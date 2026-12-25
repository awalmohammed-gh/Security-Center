# Phase 2: sign-in and application shell

This phase builds the way into the console and the frame around every page:
sign-in with a second factor, navigation, the application selector, search,
notifications and your account. The 18 pages can be opened. Until its phase is
built, each says what it will offer instead of showing controls that do nothing.

- [See it](#see-it)
- [The way in, in one picture](#the-way-in-in-one-picture)
- [Where things are](#where-things-are)
- [The code, step by step](#the-code-step-by-step)
- [Follow one search through the code](#follow-one-search-through-the-code)
- [How it is tested](#how-it-is-tested)
- [Limits](#limits)

## See it

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>. The sign-in page shows the demonstration accounts,
the password (`demo-console`) and the code (`246810`). They are made up and
open nothing else. Never enter a real password.

Things to try:

- Enter a wrong password five times. Sign-in pauses for 30 seconds.
- Sign in as Lena Fischer, whose invitation is still open.
- Choose **GreenFarm** in the sidebar, then search for `dwadie`. Nothing is
  found, because every search stays inside the chosen application.
- Press `/` or Ctrl+K (Cmd+K on a Mac), and use the arrow keys and Enter.
- Open the notification **Approval requested**, approve it, and watch the
  request become a confirmed result.
- Open **Demo**. Act as another member, simulate a failure, or let your sign-in
  expire. After signing in again you are back on the same page.
- Collapse the sidebar, or open the console on a phone.

## The way in, in one picture

```text
  signed out ── right password ──► second factor needed ── right code ──► signed in
      ▲                                    │                                  │
      ├── 5 wrong codes, or 5 minutes ─────┘                                  │
      └── sign out, or 8 hours ───────────────────────────────────────────────┘
```

The service holds this state. Pages only ask for it, and `AuthGate` shows the
page that belongs to it.

## Where things are

| Place | Holds |
| --- | --- |
| `src/services/mock/auth.ts` | The simulated sign-in: passwords, codes, limits. |
| `src/services/mock/search.ts` | Search over all records, and the health answer. |
| `src/features/auth` | The gate, both sign-in pages, password reset. |
| `src/features/shell` | Sidebar, top bar, scope, search, health, notifications. |
| `src/features/records` | Panels that show one record beside any page. |
| `src/features/demo` | The demonstration controls, now reachable everywhere. |
| `src/features/planned` | What each unfinished page will offer. |
| `src/state/shell.ts`, `preview.ts` | Which dialog and which record are open. |
| `src/app/(auth)`, `src/app/(console)` | The routes. Names in brackets group pages and do not appear in the address. |

## The code, step by step

### 1. The simulated sign-in

The contract (`src/services/contracts.ts`) describes who is signed in as one of
three shapes: `signed_out`, `mfa_required` or `signed_in`. Only the last one has
a member. A page that forgets to check gets an error from TypeScript, not a
blank name on screen.

`auth.ts` implements it with the rules a real service needs:

- **The same answer for a wrong password and an unknown address.** Otherwise the
  form would tell strangers who has an account. The password reset does the same.
- **Limits.** Five wrong passwords pause the sign-in. Five wrong codes lead back
  to the start. The password step is valid for five minutes, a sign-in for eight
  hours.
- **An audit entry** for sign-ins, failures and sign-outs.

`context.ts` decides who is asking, for every request. Without a sign-in it
throws `unauthenticated`, before it even looks for the record. A visitor
therefore cannot find out which ids exist.

The browser tab remembers only the member's id and the times, in
`sessionStorage`. No password, code or token is ever stored.

### 2. The gate

`AuthGate` (`src/features/auth/auth-gate.tsx`) wraps the pages and is told which
state they need. It has three outcomes:

1. The state fits: show the page.
2. It does not: take the page down, drop the loaded records, and lead to the
   right page.
3. The service does not answer: say so, with a button to try again.

The page is only created in the first case, so a typed password disappears with
its form. The gate asks again every minute, which ends an idle screen too.

When a sign-in expires, the address gets `?next=/audit`, so you continue where
you stopped. `returnPath` (`src/lib/return-path.ts`) accepts only pages of this
console. Without that check, a prepared link could send people to a copy of the
site right after they signed in.

The gate is a matter of display, not protection. The service checks every
request itself, and the real backend must as well.

### 3. The sign-in pages

`login-view.tsx` and `mfa-view.tsx` share `AuthFrame`. Both check the input with
the rules in `src/validation` before asking the service. A wrong password is
cleared and gets the focus, so you can type again at once. `AuthProblem` turns a
service error into a message that says no more than the visitor needs to know.

The help for the demonstration sits in its own box outside the form. It comes
from `useDemo()`, which returns nothing once a real backend is connected. The
box then disappears without a change to the pages.

### 4. The frame

`src/app/(console)/layout.tsx` is short:

```tsx
<AuthGate needs="signed_in">
  <ConsoleShell>{children}</ConsoleShell>
</AuthGate>
```

Next.js keeps a layout in place while the page inside changes, so the sidebar
keeps its position and an open record stays open.

- **`navigation.ts`** lists every page once: path, title, icon. The sidebar, the
  breadcrumb and search all read it. A test checks that each entry has a page.
- **`sidebar.tsx`** has three forms: full, icons with tooltips, and a panel that
  slides in on phones. Tablets always get the icons.
- **`scope-selector.tsx`** sets the application for the whole console. The top
  bar repeats the choice, because acting on the wrong application is the mistake
  this platform must prevent.
- **`health-indicator.tsx`** answers two separate questions: does this console
  respond, and do the applications report. It says that reporting does not mean
  secure.
- **`notification-center.tsx`** ignores the chosen scope on purpose, so a serious
  incident elsewhere is not missed. It never shows applications the member may
  not access.

### 5. Records beside the page

Search and notifications have to lead somewhere, although the incident page only
arrives in Phase 4. `RecordPreview` shows any record in a panel: application,
incident, account, session, event or response action. Records link to each
other, so you can go from an event to its account and on to a session. Later
pages use the same panels.

A request that waits for approval can be decided there. The buttons appear only
for members who may decide, and nobody can approve their own request. The
service checks both again.

### 6. Unfinished pages

`plans.ts` holds one entry per page that is still to come. When a page is built,
its entry and its placeholder go away.

## Follow one search through the code

1. **You press `/`.** `useSearchShortcut` opens the dialog, unless you are typing
   in a field or another dialog is open.
2. **You type `203.0.113`.** `useDebounced` waits until you pause for a fifth of
   a second. Matching pages of the console appear at once, since they need no
   request.
3. **`queries.search(scope, text)`** asks the service. The scope is part of the
   request, so results of another application cannot slip in.
4. **`search.ts`** checks what the member may see, goes through every kind of
   record, and returns the first four of each kind with the total.
5. **Old results are not offered.** While newer ones load, Enter must not open a
   record that belongs to an earlier text.
6. **You press Enter.** `usePreview` notes the record, and `RecordPreview` shows
   it beside the page. The focus never left the text field: it only points to
   the marked result, which is how screen readers expect it.

## How it is tested

`npm run check` runs the types, the lint rules, the tests and a production
build. New tests cover:

- the sign-in: both steps, wrong entries, limits, expiry, refresh, open
  invitations, and that nothing secret is stored;
- search: every kind of record, and no result outside the scope or the member's
  access;
- the return address, with ten hostile or useless examples;
- the navigation: every entry has a page.

The result was also used in a real browser, on desktop, tablet and phones down
to 320 pixels, in both themes: every page, every sign-in state, keyboard use,
approval requests, names for screen readers, contrast and cut-off content.

### Errors found and fixed on the way

| Found | Fixed |
| --- | --- |
| Without a sign-in, a missing record and an existing one gave different answers | Who is asking is checked first |
| The pause after five wrong passwords was not shown | The countdown follows the latest answer |
| The build failed on an icon handed from server to browser code | The placeholder page now runs in the browser |
| The keyboard focus was lost after a dialog opened from the phone menu | It moves to the page content |
| Open popovers added a second "banner" for screen readers | Panels no longer use that element |
| The approval buttons were missing until the application had loaded | They appear at once and show that they load |

## Limits

- The sign-in is a simulation and protects nothing. The password is on the page.
- Password change, second-factor setup and signed-in devices follow in Phase 9.
- No email is sent for a password reset, and the page says so.
- Search shows the first four records of each kind. Full lists follow with their
  pages.
- The browser tests are not part of this repository, because they need a
  package that has not been approved.
