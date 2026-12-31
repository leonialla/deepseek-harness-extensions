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
| `pnpm pack:release`              | Produce one prebuilt DSH bundle with private plugins and SHA-256 checksums                                                                                                                          |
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

GitHub Actions installs locked dependencies, builds production plugins, and runs `pnpm pack:release` on Linux. CI does
not run tests. Branch and pull-request builds upload the archive, `SHA256SUMS`, and a package manifest as workflow
artifacts. Version tags publish those files to GitHub Releases. Only the release job has repository write access.

The prebuilt archive uses the root collection version and the `@dsh-extensions/bundle-all` identity. It includes every
internal runtime dependency as a bundled npm dependency, including RTK and the terminal interface. Harness and React
remain external peers; ordinary third-party dependencies use the versions in the workspace lockfile and install on the
user's platform. The archive contains built `lib/` entries and declared, Git-tracked resources; local native executables,
diagnostics, caches, credentials and development dependency trees are excluded. No install-time source build is needed.

Use the Release asset's `.tgz` download URL with `dsh plugin --profile desktop add <url> --ignore-scripts`. The Release page and GitHub's
automatic source archives are not plugin installation URLs. `--ignore-scripts` keeps optional native installation scripts such as Frida disabled; approve and rebuild those separately when needed. Add a newer version's asset URL to upgrade, or remove
`@dsh-extensions/bundle-all` to uninstall. RTK requires an installed `rtk` command or a configured executable path.
The source-development installer (`pnpm install:local`) removes legacy standalone RTK, terminal and retired animation entries while preserving other profile settings. Installing a Release URL does not run that migration script; review any separately installed legacy entries when switching an existing profile.

Local verification remains available through `pnpm check`, `pnpm test:coverage`, and `pnpm check:full`. Installed-profile
and native-resource checks require the original DSH executable and prepared resources. The real RTK pipe test runs when
`rtk` is available on PATH, or at `DSH_RTK_PATH`; otherwise it reports a skip. Process cancellation remains covered
without RTK. Imported knowledge assets retain their original bytes so source-lock digests survive Git checkout.

After review, commit the source and tag it as `v<root package.json version>`. The release packager rejects a tag/version
mismatch. Push the commit and tag to trigger the build and release jobs. Packages remain private; CI does not publish to npm.

## Migrating a linked profile to a Release

A profile installed with `pnpm install:local` contains source links. Stop DSH and back up its profile configuration and data before switching installation methods. Remove the linked collection and the development root entry through the original plugin manager, then install the Release asset. For the two links created by this repository's development installer:

```sh
dsh plugin --profile desktop remove deepseek-harness-extensions @dsh-extensions/bundle-all
dsh plugin --profile desktop add https://github.com/leonialla/deepseek-harness-extensions/releases/download/v0.1.7/dsh-extensions-0.1.7.tgz --ignore-scripts
```

Remove only entries actually present in the profile. Use the same procedure with `--profile web` if that profile was linked too. `--ignore-scripts` applies to `add`; the plugin manager's `remove` command does not accept it. Replacing the dependency specifier alone can leave an existing pnpm source symlink in place, so verify that `node_modules/@dsh-extensions/bundle-all/package.json` resolves inside the installed profile and reports the collection's Release version.

Keep the existing YAML patch, unrelated dependencies, native resource paths and DSH data. Uninstalling and reinstalling the collection does not move or delete managed workspace directories. Native resources prepared inside the checkout still require that directory, unless their configuration is moved to a separately maintained resource location. Restart DSH after installation.

For a release, first verify and install the local prebuilt archive through the same `dsh plugin add <archive>` interface, inspect the affected UI and preserved data, then publish the matching tag. After CI publishes the asset, install its download URL so the profile records the public Release rather than a local candidate path.
