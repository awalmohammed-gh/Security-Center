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

Open <http://localhost:3000>. For now it shows the design system, where you can
try the finished parts. The console pages follow phase by phase.

## Check it

```bash
npm run check
```

This runs the types, the lint rules, the tests and a production build.

## Read about it

- [Roadmap](docs/roadmap.md): what is done, and what comes next
- [Phase 1: project foundation](docs/phase-1-foundation.md): the code explained
