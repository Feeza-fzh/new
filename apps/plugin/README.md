# Design Decision Log — Figma Plugin

Figma plugin client for Design Decision Log (`apps/plugin`).

## Requirements

- Node.js 26 Active LTS (`.nvmrc`) and `pnpm`

## Commands (run from repository root)

- `pnpm install --frozen-lockfile` — install workspace dependencies
- `pnpm build` — build `dist/ui.html` (Vite singlefile) and `dist/code.js` (Vite IIFE)
- `pnpm dev` — watch both plugin builds
- `pnpm typecheck` — check main-thread and UI TypeScript projects
- `pnpm lint` — run ESLint with zero warnings allowed
- `pnpm format:check` — check formatting with Prettier
- `pnpm test` — run Vitest suites

## Load in Figma

1. Run `pnpm build` from the repository root.
2. In Figma Desktop, open **Plugins → Development → Import plugin from manifest...**
3. Select `apps/plugin/manifest.json`.
