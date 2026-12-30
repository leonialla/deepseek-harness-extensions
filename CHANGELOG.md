# Changelog

## v0.1.1

- Show composer completions inline. Tab accepts a suggestion into the draft; Escape dismisses it. Suggestions never send a message automatically.
- Suggest a follow-up question after a reply completes when the composer is empty. Ignore failed or interrupted turns, cancel stale requests, and avoid repeated requests for a dismissed suggestion.
- Pause draft completions during IME composition and preserve provider error codes and diagnostics in RPC failures and Session records.
- Use full npm package names and concise capability summaries throughout the extension list. Complete missing metadata exports and remove the overall introduction from extension detail headers.

- Ship one prebuilt DSH-installable Release tarball with private internal plugins included.
- Include RTK and terminal UI in the main bundle; remove the startup animation plugin and its source.
- Build and package in CI without running tests; version tags publish the installable archive and checksums.

Custom model providers must declare their supported reasoning efforts and wire protocol correctly for autocomplete to request reasoning off. See the [interactions configuration notes](packages/interactions/README.md).
