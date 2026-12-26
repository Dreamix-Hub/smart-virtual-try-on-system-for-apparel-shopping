# SENEXA web

The SaaS frontend for the virtual try-on system: marketing site, user dashboard,
credit packs and the developer portal. Built with Next.js 15 (App Router),
TypeScript and Tailwind CSS v4.

The older static prototype lives in `../frontend/` and keeps working until the
features here replace it.

## Requirements

- Node.js 20.9 or newer; 22 LTS recommended (`.nvmrc` pins 22, so `nvm use` picks it up)
- The FastAPI backend from `../backend/` running locally for API calls

## Getting started

```bash
cp .env.example .env.local   # then edit if your backend runs elsewhere
npm install
npm run dev                  # http://localhost:3000
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check without emitting files |

## Layout

```
src/
  app/          routes (App Router)
  components/   shared UI components
  lib/
    env.ts      typed public environment variables
    api/        backend client (unwraps the backend's { status, data } envelope)
```

## Environment

| Variable | Purpose |
| --- | --- |
| `BACKEND_URL` | FastAPI base URL, e.g. `http://127.0.0.1:8000`. Server-side only: the browser calls `/api/*` on this site and Next.js proxies it (see `next.config.ts`), so the backend's session cookie is first-party. `NEXT_PUBLIC_API_BASE_URL` is still read as a fallback. |
