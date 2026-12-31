# Project instructions

This repository maintains an opinionated plugin collection for the original DeepSeek Harness, mostly ported from Water-Run/DSHU. Read `docs/architecture.md` before changing packages; keep `docs/plugins.md` and package READMEs consistent with the current implementation.

- Use pnpm workspaces and the named catalogs in `pnpm-workspace.yaml`.
- Write runtime code, tooling, configuration and tests in TypeScript / ESM.
- Use tsdown for production packages, Vitest for tests, and Vite for client development.
- Use ESLint with `@antfu/eslint-config` for formatting and lint. Run `pnpm format` after edits.
- Declare package dependencies explicitly. Keep Harness and internal extension packages external to bundles; use appropriate Harness peers rather than bundling another runtime.
- Keep shared TypeScript types in `types.ts`; use explicit imports and no new path aliases.
- Preserve source licenses and authorship when migrating code or assets.
- Custom model-visible context must remain reconstructable from the Session log. Optional plugin records cannot be the sole store for required business state.
- Do not patch, rebuild, vendor or replace the original Harness kernel. Dynamically loaded extensions must use public extension points. Record any required original-kernel changes separately; do not import or patch the sibling fork as an implicit dependency.
- Keep packages private until their implementation, distribution, compatibility and licensing have been reviewed.
- Run all builds, tests and release packaging through the root isolated commands. Never run tsdown/Vitest or recursive package builds in the source checkout, reuse its node_modules in a test checkout, or copy generated outputs back into it. Installed clients may still link to this checkout. `pnpm install:local` is an explicit archive installation operation and must never be part of validation or publication.
- Verify with `pnpm check`. Run `pnpm test:coverage` when changing covered behavior. Use `pnpm check:full` with an installed DSH executable and prepared native resources for runtime integration. Report only checks actually run.
- Use meaningful behavior, integration and artifact tests. Do not add placeholder passing tests.
- Work on `main`; do not create commits, publish packages, push or create remote repositories without user authorization.

- Keep the English and Chinese top-level READMEs consistent. Preserve source attribution and exclude local diagnostics, platform binaries, credentials and personal profile data from Git.
