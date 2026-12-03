---
trigger: glob
globs: "**/*.ts, **/*.tsx, **/*.mjs, **/package.json, **/tsconfig*.json, **/.nvmrc"
description: "Code style. Hard rules C-01 to C-08 on Node LTS, strict TypeScript, no any, errors, logging, lint. Part 2 is guidance."
---
# 07 Code style

Applies to all code you write.
Part 1 is law. Breaking a rule in Part 1 fails the task, even if the code works.
Part 2 is guidance. Follow it. A breach is fixed in review and does not fail the task.

## Part 1: Hard rules

- **C-01.** Use the current Active LTS release of Node.js. Check the Node.js release schedule at project start. As of November 2026 the Active LTS is Node.js 26. Pin the major in `.nvmrc` and in `engines` in `package.json`. Never use a Current, odd-numbered, or pre-release Node.js version.
- **C-02.** For every other tool, use the latest stable release at project start. Never use an alpha, beta, canary, or release-candidate build.
- **C-03.** Turn on `strict` and `noUncheckedIndexedAccess` in TypeScript.
- **C-04.** Never use `any` or `@ts-ignore`. Use `unknown` and narrow it with Zod.
- **C-05.** Never swallow an error. Throw a typed `AppError` that carries one `ApiError` code from PRD 7.6.
- **C-06.** Never leave `console.log` in committed code. Use the logger module (N-12).
- **C-07.** Run ESLint with `typescript-eslint` and Prettier. Treat lint warnings as errors. Never add `eslint-disable` without a comment that names the reason.
- **C-08.** Infer types from the Zod schemas. Never hand-write a type that a schema already describes.

## Part 2: Guidelines

- Use ES modules, `import type` for types, and named exports. Use default exports only where Next.js requires them.
- Use `async`/`await`, `const`, optional chaining, and the built-in `fetch`. No callbacks, no `var`, no lodash, no moment.
- Use function components and hooks in React. No class components.
- Keep one job per file. Aim for files under 300 lines, functions under about 40 lines, and nesting under 3 levels. Use early returns. Avoid nested ternaries.
- Pass an options object when a function takes more than 3 parameters.
- Avoid non-null `!`. Avoid `utils.ts` and `helpers.ts` dumping files. Name files after what they do.
- Delete dead and commented-out code. Report missing work in your final report instead of leaving a `TODO`.
- Use `camelCase` for variables and functions, `PascalCase` for types and React components, `kebab-case` for file names. Keep enum values and Prisma names exactly as the schema writes them.
- Use PRD words for names: `decision`, `revision`, `figmaLink`, `supersede`.
- Comment why, not what. Where code enforces a requirement or a rule, add its ID in a short comment, for example `// BIL-1, N-02`.