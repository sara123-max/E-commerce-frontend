# TuniShop — Frontend

React 19 + TypeScript + Vite + Tailwind CSS v4 + shadcn/ui.
One single app with several areas: public platform site, authentication, merchant dashboard,
platform Super Admin, and the shop storefront (resolved from the subdomain).

## Getting started

```powershell
npm install
npm run dev        # http://localhost:5173
```

The API URL comes from `VITE_API_BASE_URL` (see `.env.development`, defaults to
`http://localhost:5000/api/v1`). To override it locally, copy `.env.example` to `.env.local`.

## Scripts

| Command                | What it does                                  |
| ---------------------- | --------------------------------------------- |
| `npm run dev`          | Development server with hot reload            |
| `npm run build`        | Type-check (`tsc -b`) then production build   |
| `npm run lint`         | ESLint                                        |
| `npm run format`       | Format every file with Prettier               |
| `npm run format:check` | Check formatting without changing files       |
| `npm test`             | Run the tests once (Vitest + Testing Library) |
| `npm run test:watch`   | Run the tests in watch mode                   |

A Husky pre-commit hook runs ESLint and Prettier on staged files.

## Folder structure

```
src/
├─ app/                 App root: router, global providers, TanStack Query client
├─ components/
│  ├─ ui/               shadcn/ui primitives (generated — add with `npx shadcn add <name>`)
│  └─ shared/           Reusable composed components (TextField, ...)
├─ features/<module>/   One folder per business module
│  ├─ api/              API calls + TanStack Query hooks
│  ├─ components/       Module-specific components
│  ├─ pages/            Route pages
│  └─ schemas/          Zod schemas (form validation)
├─ layouts/             Page layouts per area (PlatformLayout, AuthLayout, DashboardLayout...)
├─ lib/                 api-client, env, utils
├─ test/                Test setup and render helpers
└─ types/               Shared TypeScript types (API errors...)
```

## Conventions

- **Server state** with TanStack Query; never copy API data into local state.
- **Forms** with React Hook Form + Zod (`zodResolver`), using `TextField` for accessible fields.
- **API calls** only through `src/lib/api-client.ts` (JSON, cookies, ProblemDetails → `ApiError`).
- Tailwind only — no new `.css` files (theme tokens live in `src/index.css`).
- UI text in **French**; code, identifiers and comments in **English**.
- No `any` unless justified in a comment.
