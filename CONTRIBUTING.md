# Contributing

Contributions should fit this project's role as an opinionated DSH plugin collection. Most ported functionality comes from DSHU; DSH remains the host. Changes use public DSH extension APIs and retain source licenses and authorship.

## Development

Use the pinned Node and pnpm versions, then install with `pnpm install --frozen-lockfile`. Read [architecture](docs/architecture.md) before changing packages and follow [AGENTS.md](AGENTS.md).

Run `pnpm format` and `pnpm check` after changes. Root build/test commands create independent snapshots; never bypass them with recursive package builds or direct tsdown/Vitest calls in a checkout that a running client may use. Generated outputs remain outside the source repository. Installation is explicit and is not part of verification or publication. Update affected package documentation and regenerate `docs/plugins.md` with `pnpm docs:generate` when package responsibilities or dependencies change. Keep [English](README.md) and [Chinese](README.zh-CN.md) README content consistent.

Add behavior tests for fixes and new capabilities. Inspect changed UI states in an assembled application, including affected keyboard behavior, narrow layouts, and themes. Installed-host and native-tool checks require extra setup; see [development](docs/development.md).

## Pull requests

Describe the observable change, checks run, compatibility impact, and sources of ported code or assets. Keep unrelated refactors separate. Avoid committing local traces, credentials, personal paths, generated builds, platform executables, or test reports. Meaningful tests and synthetic fixtures belong in the repository.

Coordinate DSH upgrades across the package catalog, overrides, peers, and lockfile. Automated dependency updates exclude the DSH package family so a partial update does not mix incompatible host interfaces.

## License

Contributions are provided under the license of the affected package or resource. Preserve its `LICENSE`, `NOTICE`, copyright statements, and third-party resource manifests. The collection's top-level GPL license does not replace individual third-party licenses.
