# DSH Extensions

English · [简体中文](README.zh-CN.md)

**An opinionated collection of plugins for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness).**

Most plugins were extracted and ported
from [DeepSeek Harness Uncensored (DSHU)](https://github.com/Water-Run/deepseek-harness-uncensored), then adapted to run
on the original DSH through its public extension APIs. The collection brings its own choices about features, defaults,
and interaction, with further development maintained here.

[Features](#features) · [Getting started](#getting-started) · [Documentation](docs/README.md) · [Contributing](CONTRIBUTING.md) · [Acknowledgements](#acknowledgements)

## Why plugins?

DSH follows an everything-is-a-plugin architecture. This project follows that architecture: DSH owns the application and
runtime, while these plugins add capabilities and compose the experience. You can upgrade the host without maintaining a
separate application fork; changes to upstream extension APIs may still require plugin updates.

DSH is the host, and DSHU is the main source of ported functionality. This is an independently maintained community
project, without an implication of endorsement by either upstream.

## Features

| Area                | Included capabilities                                                                                                             |
|---------------------|-----------------------------------------------------------------------------------------------------------------------------------|
| Conversations | Managed Default workspace sessions with separate directories and no project selection, Standard mode for sidebar-created sessions, side conversations, inline next-message suggestions, quick questions, and optional memory |
| Modes               | Security, reverse engineering, and writing presets with their own materials and settings; mode colors in session rows and pickers |
| Models and spending | Provider badges, model and reasoning controls, Agent team settings, balance history, spending reports, and optional limits        |
| Tools               | Optional session proxy integration, RTK output compression, REA integration, and offline reference material                       |
| Interface | Theme and typography controls, terminal fonts, a centered command palette, Catppuccin icons, maximized-view Conversation/Workspace tabs, account details in General settings, and compact settings lists |

Memory and proxying are disabled by default. RTK output compression and the terminal interface are included. See
the [package catalog](docs/plugins.md) for each plugin's responsibilities and dependencies.

Standard mode keeps the host coding and tool guidance plus concise workspace protection. Professional modes use task-scoped instructions; legacy Armor and refusal retries are disabled by default. A root Agent receives a collaboration identity only while Team mode is enabled. See [prompt composition](docs/prompt-composition.md) for mode boundaries and compatibility behavior.

Built-in model instructions enabled by default use English independently of the interface and response language. Custom prompts and referenced material retain their original text; legacy `prompt-appends` configurations using `language: zh` now select the English preset.

The [command palette](docs/command-palette.md) replaces sidebar search with a centered panel for chats, message text, workspaces and actions. It follows the configured search shortcut and supports all eight interface languages.

Spending uses incremental request indexes and shared state subscriptions. Balance history is appended locally with bounded chart reads and exact reconciliation; see the [performance and data notes](docs/performance.md) for migration and verification details.

## Getting started

The current integration target is **DSH 0.4.0-rc.2**. Use the Node version in [.node-version](.node-version) and the
pnpm version declared in [package.json](package.json).

Install the prebuilt release directly into your DSH profile:

```sh
dsh plugin --profile desktop add https://github.com/leonialla/deepseek-harness-extensions/releases/download/v0.1.14/dsh-extensions-0.1.14.tgz --ignore-scripts
```

The archive contains all internal plugins, including RTK output compression and the terminal interface. No source
checkout or build is required. `--ignore-scripts` keeps third-party native installation scripts, such as Frida, disabled until separately approved. Third-party runtime dependencies are installed normally; RTK itself must be on PATH or
configured through `rtkPath`. Restart DSH after installation. Upgrade by adding the archive URL of the new version.
Remove `@dsh-extensions/bundle-all` to uninstall; extension data is retained. If this profile currently uses a linked checkout, follow the [source-to-release migration steps](docs/development.md#migrating-a-linked-profile-to-a-release) first.

For local development, clone this repository and run:

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm install:local desktop
```

On macOS, the installer finds the standard DSH application path. For another installation, set `DSH_EXTENSION_DSH_CLI`
to the absolute path of the installed DSH executable. `DSH_HOME` selects a different DSH data directory.

Installation uses DSH's plugin manager, backs up the profile configuration, and installs the prebuilt archive accepted by the latest isolated check. It does not link the checkout. Restart DSH after an explicitly requested installation. Builds, tests and publishing do not install or restart the application.

The source repository excludes platform executables. Reverse engineering features that need a separate Node/Kuna runtime
require [resource preparation](docs/development.md#native-resources). Other supported REA engines can be configured in
their plugin settings.

## Development

```sh
pnpm format
pnpm check
pnpm test:coverage
pnpm pack:release
```

`pnpm check` runs repository and publication checks, type checking, lint, unit/Host/Client tests, a production build,
and isolated package-consumer tests. All builds and tests run in independent snapshots with their own dependencies, outputs and DSH data. No generated files are copied back to this checkout. The local installer verifies the accepted snapshot fingerprint and archive checksum. Packaging produces an installable prebuilt bundle and SHA-256 manifest; packages remain private and are not published to npm.

CI uses the same independent snapshot runner to build and package on Linux without running tests. Version tags attach the prebuilt bundle to a
GitHub Release. Local verification and runtime checks are described in the [development guide](docs/development.md).

## Documentation

- [Plugin catalog](docs/plugins.md): capabilities and internal dependencies.
- [Architecture](docs/architecture.md): package ownership and extension composition.
- [Development](docs/development.md): commands, native resources, and integration checks.
- [Compatibility](docs/support.md): host versions and platform constraints.
- [Internationalization](docs/i18n.md): UI language dictionaries.

Detailed package documentation is currently in Chinese. Both top-level READMEs describe the same project scope and
installation flow.

## Acknowledgements

- **[Water-Run](https://github.com/Water-Run)
  and [DSHU contributors](https://github.com/Water-Run/deepseek-harness-uncensored/blob/main/CONTRIBUTORS.md)**, whose
  work is the source of most ported plugins.
- **[DeepSeek and DeepSeek Harness contributors](https://github.com/deepseek-ai/deepseek-harness)**, for the host,
  public plugin APIs, and reused MIT-licensed code.
- [Cordis](https://github.com/cordisjs/cordis), [REA](https://github.com/morluto/rea), [Kuna](https://github.com/Noelo-Lab/kuna), [Frida](https://frida.re/), [Catppuccin Icons](https://github.com/catppuccin/vscode-icons), [PayloadsAllTheThings](https://github.com/swisskyrepo/PayloadsAllTheThings),
  and [Seep Reverse Lab](https://github.com/angusdevgo/Seep-Reverse-Lab), for the libraries, tools, artwork, and
  reference material used by this collection.

## License

The collection is maintained under [GPL-3.0-or-later](LICENSE). Individual packages and third-party resources retain
their own licenses, including MIT-licensed source from DSH and DSHU. See [NOTICE](NOTICE), package `LICENSE` and
`NOTICE` files, and resource manifests for attribution and license details.
