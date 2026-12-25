# Rexal Security Center

One console to watch the security of many web applications, look into threats and
respond to them. Each application keeps its own data, users, permissions and
response options.

> **Demonstration.** This is Stage One: the frontend, with simulated data. It is
> connected to no real application, blocks no real traffic and ends no real
> session. The backend is Stage Two.

## Run it

You need Node.js 22.13 or 24.

```bash
npm ci
npm run dev
```

Open <http://localhost:3000> and sign in with one of the made-up accounts on the
page. Their password and code are shown there. Never enter a real password.

Sign-in, navigation, search, notifications, the dashboard, live activity and
incident investigation work. The other pages follow phase by phase, and each
says what it will offer until then.

## Check it

```bash
npm run check
```

This runs the types, the lint rules, the tests and a production build.

## Read about it

- [Roadmap](docs/roadmap.md): what is done, and what comes next
- [Phase 1: project foundation](docs/phase-1-foundation.md): the code explained
- [Phase 2: sign-in and application shell](docs/phase-2-sign-in-and-shell.md): the code explained
- [Phase 3: main dashboard](docs/phase-3-dashboard.md): the code explained
- [Phase 4: live activity and incidents](docs/phase-4-activity-and-incidents.md): the code explained
