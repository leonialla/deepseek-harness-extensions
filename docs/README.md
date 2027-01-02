# Documentation

Start with the [English README](../README.md) or [中文 README](../README.zh-CN.md) for project scope, installation and attribution.

- [Plugin catalog](plugins.md): capabilities and internal dependencies, generated from package manifests.
- [Architecture](architecture.md): shared libraries, services, providers, UI and composition.
- [Managed sessions](ungrouped-sessions.md): default workspace membership, per-session directories and historical sessions.
- [Prompt composition](prompt-composition.md): mode boundaries, instruction conflicts and Session recovery.
- [Command palette](command-palette.md): search routing, eight-language UI, keyboard navigation and stable modal layout.
- [Performance and data](performance.md): incremental indexes, local history migration and isolated scale probes.
- [Development](development.md): local commands, CI, packaging and integration setup.
- [Compatibility](support.md): host versions, optional resources and support limits.
- [Internationalization](i18n.md): UI dictionaries and formatting conventions.
- [Package index](../packages/README.md): source packages by responsibility.
- [Contributing](../CONTRIBUTING.md): development and pull-request conventions.
- [Security](../SECURITY.md): reporting vulnerabilities without exposing private data.

Detailed package references are currently maintained in Chinese. Configuration fields, exports and SDK peers are defined by the owning package's public types and package.json.
