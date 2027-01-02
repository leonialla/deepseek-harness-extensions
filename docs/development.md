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
| `pnpm install:local desktop`     | Explicitly back up a DSH profile and install the archive accepted by the latest isolated check                                                                                                                              |

Run formatting to completion before editing again. Formatting and catalog generation intentionally edit authored source.
Every root build, typecheck, lint, test, coverage, integration check and packaging command instead creates an independent
Git checkout outside this repository, including current staged, unstaged and untracked authored changes. Deleted files
are excluded. Dependencies are installed from the frozen lockfile into that checkout as copies, using a store reserved
for isolated runs. No node_modules, lib, dist, test data, cache or report directory links back to the source checkout.

The runner prints its workspace and result directory. Set `DSH_EXTENSION_BUILD_HOME` to choose storage; paths inside
the source checkout, its ancestors or aliases to them are rejected. Each invocation has its own workspace, DSH_HOME,
temporary directory and test caches. Dependency downloads and registry metadata use a separate cache reserved for isolated runs. Ignored personal configuration, credentials, diagnostics and existing outputs are not
copied. Native resources are copied as independent files only for explicit native/integration checks. Offline icon seeds
are used for reproducible checks. Failed runs are retained for inspection, and never become installation candidates.

`pnpm check` builds, tests and packages in one snapshot. Its successful result is recorded outside the source checkout;
`pnpm install:local` checks the current authored fingerprint, package version and archive checksum against that result.
No generated output is copied back. Watch tests watch the retained snapshot; restart the command to capture new source
edits. Direct tsdown/Vitest/package-build calls in the original checkout are blocked before they can write outputs.

Do not run recursive package builds or reuse a source checkout's node_modules for release verification. A running client
may still link to that checkout. The isolation is a build/data-directory boundary, not an operating-system sandbox.

## Reproducible resources

Dependency installation in the source checkout does not regenerate artwork. Isolated commands prepare the committed Catppuccin seed artwork with `DSH_ICONSET_OFFLINE=1`, and build the stylesheet inside the snapshot. The updater retains its official release verification logic for explicitly managed asset updates.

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

Set `DSH_EXTENSION_NATIVE_RESOURCES` to that snapshot's `packages/rea-resources/assets` directory for subsequent native checks. Existing prepared resources in the source checkout are copied read-only into a test snapshot when this variable is absent.

Preparation creates a new `packages/rea-resources/assets/<platform>-<arch>/` directory inside its independent snapshot, retains licenses, and records
executable hashes and versions. It refuses to overwrite an existing directory. macOS Node copies are ad-hoc signed so
the separate process can load its native addons. These resources are local build inputs and are not committed. Native
tests also require a C compiler; `CC` selects it, with `clang` as the default. Ghidra tests require their own
Java/Ghidra setup and report a skip when it is absent.

Native acceptance rebuilds the approved Frida bindings inside its independent snapshot. Ordinary build, test and
release commands continue to skip dependency installation scripts.

## Installed DSH integration

Set `DSH_EXTENSION_DSH_CLI` to the absolute path of an installed DSH executable, then run `pnpm test:profile`. The test
uses an isolated DSH home and synthetic model responses; it does not use a personal profile or send paid model requests.
A missing executable fails this explicitly requested check.

The local installer is an explicit operation, separate from all checks and releases. It installs the independently
verified prebuilt archive through DSH's original plugin manager, retaining a copy beside its persistent profile backup so temporary build cleanup cannot break future dependency resolution; it never links the development checkout. When migrating
an older linked installation, it removes only the legacy root/bundle links, backs up profile manifests and patch files,
and preserves unrelated dependencies, bundles and preferences. Backups remain under `DSH_HOME/extension-backups/`;
DSH_HOME defaults to `~/.dsh`. Restart DSH only after an explicitly requested installation.

Builds, tests and publication never call the installer or restart the current application. Real accounts, paid providers
and remote connections need separately authorized integration scenarios; deterministic tests do not establish them.

## CI and releases

GitHub Actions invokes `node scripts/isolated.ts ci:release` on Linux. This installs locked dependencies, builds and packages in an independent snapshot and exposes its release directory to artifact upload. CI does not run tests; local test/check commands use the same isolation boundary. Branch and pull-request builds upload the archive, `SHA256SUMS`, and a package manifest as workflow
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

An older profile installed with the legacy `pnpm install:local` workflow may contain source links. Stop DSH and back up its profile configuration and data before migrating such an installation. Remove the linked collection and the development root entry through the original plugin manager, then install the Release asset. For the two links created by this repository's development installer:

```sh
dsh plugin --profile desktop remove deepseek-harness-extensions @dsh-extensions/bundle-all
dsh plugin --profile desktop add https://github.com/leonialla/deepseek-harness-extensions/releases/download/v0.1.13/dsh-extensions-0.1.13.tgz --ignore-scripts
```

Remove only entries actually present in the profile. Use the same procedure with `--profile web` if that profile was linked too. `--ignore-scripts` applies to `add`; the plugin manager's `remove` command does not accept it. Replacing the dependency specifier alone can leave an existing pnpm source symlink in place, so verify that `node_modules/@dsh-extensions/bundle-all/package.json` resolves inside the installed profile and reports the collection's Release version.

Keep the existing YAML patch, unrelated dependencies, native resource paths and DSH data. Uninstalling and reinstalling the collection does not move or delete managed workspace directories. Native resources prepared inside the checkout still require that directory, unless their configuration is moved to a separately maintained resource location. Restart DSH after installation.

For a release, run `pnpm check`, then `pnpm pack:release`. Both use independent snapshots. Qualify a candidate with
`DSH_EXTENSION_RELEASE_ARCHIVE=/absolute/path/to/the/archive pnpm test:profile`; the runner copies the archive into its
own run, and the test installs/uninstalls only a temporary profile. After reviewing the resulting source, commit and tag
it, then verify CI's public archive, manifest and checksum. Do not install either candidate or public artifacts into the
user's current profile as part of publication. Installation requires an explicit user request.
