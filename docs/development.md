# Development

Use the Node version in [.node-version](../.node-version) and the pnpm version in [package.json](../package.json).
Runtime code, tooling, configuration and tests use TypeScript / ESM. Host and Client have separate strict type-checking
programs that reject unused locals and parameters; workspace imports use package names and public exports.

## Commands

| Command                          | Purpose                                                                                                                                                                                |
|----------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `pnpm install --frozen-lockfile` | Install the locked workspace dependencies                                                                                                                                              |
| `pnpm format`                    | Format source, configuration and Markdown with ESLint                                                                                                                                  |
| `pnpm check`                     | Check package dependencies, documentation links and publication files; typecheck, lint, test, build, verify package consumers, then repeat typecheck and lint against generated output |
| `pnpm test:coverage`             | Measure coverage for repository tooling and build helpers                                                                                                                              |
| `pnpm test:profile`              | Verify installation, operation, uninstall and reinstall in an isolated installed DSH profile                                                                                           |
| `pnpm test:native`               | Exercise prepared REA resources with owned native samples                                                                                                                              |
| `pnpm check:full`                | Run portable checks followed by installed-profile and native checks                                                                                                                    |
| `pnpm docs:generate`             | Regenerate the plugin catalog from package manifests                                                                                                                                   |
| `pnpm pack:extensions`           | Produce package tarballs and a relative-path SHA-256 manifest                                                                                                                          |
| `pnpm install:local desktop`     | Back up and link the verified checkout into a DSH profile                                                                                                                              |

Run formatting to completion before editing again. After changing package descriptions or dependencies, regenerate the
catalog. Build outputs live in each package's `lib/`; development resolution uses `src/`. Shared build configuration
lives in `tooling/build-config`, with test infrastructure under `tooling/testing` and `tooling/test-support`.

## Reproducible resources

The installation hook checks the latest official Catppuccin release, verifies its SHA-256 digest, and extracts artwork
and licenses. CI sets `DSH_ICONSET_OFFLINE=1` to use committed seed artwork without checking for updates. To use the
same behavior locally, set that environment variable before installing; `pnpm build` also regenerates the icon
stylesheet from available assets.

Downloaded icon generations, generated stylesheets, local diagnostics, coverage reports, package archives and platform
executables are excluded from Git. Original artwork, knowledge resources, source attribution and licenses remain part of
the source distribution. `pnpm check:release` checks Git's publication set, including the index, for local outputs,
oversized files, developer home paths and common credential patterns. It is a focused guard, not a complete secrets
audit.

## Native resources

Native analysis requires a platform-compatible standalone Node executable and, for the Kuna provider, Kuna 1.1000.
Obtain them and their license files from [Node.js](https://nodejs.org/en/download) and
the [Kuna release](https://github.com/Noelo-Lab/kuna/releases/tag/v1.1000), verify their published checksums, and
prepare them with:

```sh
pnpm resources:prepare /absolute/path/to/node /absolute/path/to/NODE-LICENSE /absolute/path/to/kuna /absolute/path/to/KUNA-LICENSE /absolute/path/to/KUNA-NOTICE
pnpm test:native
```

Preparation creates a new `packages/rea-resources/assets/<platform>-<arch>/` directory, retains licenses, and records
executable hashes and versions. It refuses to overwrite an existing directory. macOS Node copies are ad-hoc signed so
the separate process can load its native addons. These resources are local build inputs and are not committed. Native
tests also require a C compiler; `CC` selects it, with `clang` as the default. Ghidra tests require their own
Java/Ghidra setup and report a skip when it is absent.

## Installed DSH integration

Set `DSH_EXTENSION_DSH_CLI` to the absolute path of an installed DSH executable, then run `pnpm test:profile`. The test
uses an isolated DSH home and synthetic model responses; it does not use a personal profile or send paid model requests.
A missing executable fails this explicitly requested check.

`pnpm check` records an `artifacts/verified.json` source fingerprint. The local installer refuses changes made after
that check. It backs up the profile package manifest, lockfile, workspace configuration and YAML patch before linking
plugins, and verifies that existing dependencies and bundles remain present. Backups are stored under
`DSH_HOME/extension-backups/`; `DSH_HOME` defaults to `~/.dsh`.

Keep the linked checkout in place and restart DSH after installation. Real accounts, paid providers and remote
connections need separate integration scenarios and credentials; deterministic tests do not establish those external
results.

## CI and releases

GitHub Actions runs `pnpm check` on Linux, macOS and Windows for pull requests, main-branch pushes, version tags and
manual runs. Linux also runs tooling coverage and packs every package. The workflow uses pinned Actions revisions,
locked dependencies, cached pnpm downloads, read-only repository permissions and no personal DSH installation.

Installed-profile and native-resource tests remain explicit additional checks. Prepare matching resources and run
`pnpm check:full` before distributing a runtime-enabled build. CI does not publish npm packages, create GitHub releases
or push tags.

The real RTK pipe test runs when `rtk` is available on PATH, or at `DSH_RTK_PATH`; otherwise it reports a skip.
Process cancellation remains covered without RTK. Imported knowledge assets retain their original bytes through Git
checkout so their source-lock digests are identical on each platform.
The isolated package consumer prefers cached dependencies and fetches missing registry metadata when needed; a fresh
frozen-lockfile installation alone does not populate metadata for the dependency ranges in package archives.

The collection version is declared in root `package.json`. After review, commit the intended source files, tag that
commit as `v<version>`, and push the commit and tag to the intended repository. The first remote CI run verifies the
hosted platform matrix; local macOS results do not establish Linux or Windows success.
