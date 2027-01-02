# Changelog

## v0.1.14

- Grow the composer to fit wrapped autocomplete suggestions, retaining the original height limit and scrolling for longer text.
- Remeasure suggestions when width or typography changes and restore the original input height on dismissal, typing, acceptance and unmount.

## v0.1.13

- Replace sidebar search with a centered command palette for chats, message text, workspaces and actions, with all eight interface languages and existing search shortcut preferences preserved.
- Route search directly to the palette, keep its input focused and its height stable across loading, results and empty states, and remove the extra sidebar search icon.
- Update spending limits and reports through incremental request indexes, revision-aware snapshots and shared client subscriptions; retain transactional admission and cross-process recovery checks.
- Append balance samples to SQLite with atomic import of existing JSON history, bounded chart reads and exact reconciliation. Preserve the old JSON files; older versions do not see new SQLite samples.
- Reuse immutable memory tokenization and share strict client RPC codecs. Minify browser bundles and group matching file-icon selectors while preserving their priority.
- Document data migration, synthetic performance measurements and isolated validation. Keep installation separate from release publication.

## v0.1.9

- Use a shared, narrower settings content column and align page headers, configuration actions, and General groups.
- Arrange account identity and balance side by side when space allows, stack them in narrow windows, and wrap long account names.
- Present model providers as continuous rows, compact the add-provider action, and give auxiliary model selectors more room.
- Replace oversized plugin artwork tiles with compact settings rows, trailing arrows, and a header-level plugin-list action. Preserve native navigation, authentication, and settings operations.

## v0.1.8

- Apply code font weight, ligatures, and custom OpenType features to command-card directories, commands, and output rendered by the original TerminalBlock.
- Preserve ANSI bold and colors, original command text and blank lines, copying, and output scrolling. Interface controls and the independent interactive terminal retain their own typography.

## v0.1.7

- Use English for the built-in model instructions enabled by default across all eight modes, independently of interface and response languages.
- Default workspace protection to English and accept legacy `prompt-appends` `language: zh` settings as an English alias. Replace previously logged Chinese presets through the original same-source Session update mechanism.
- Use an English scene example in follow-up prediction while preserving localized suggestions, custom prompt text, project instructions, and quoted material.
- Verify legacy configuration, Session replay, literal custom text, and English workspace protection in the original runtime's mode assemblies.

## v0.1.6

- Place the command card's directory on its own first line and start the command below it, so long workspace names cannot squeeze the command into a narrow column.
- Preserve authored command lines and blank lines while retaining the original copy control, status, and output scrolling.

## v0.1.5

- Keep common professional-mode guidance in the preset persona and remove repeated paragraphs from field manuals. Respect the requested output format, make calibration drafts optional, and save project files only for requested, permitted persistent work.
- Gate collaboration and tool guidance on the current Team, plan, and tool-visibility state. Return subagent results through the runtime instead of requiring a second final-result message.
- Make Seep and PayloadsAllTheThings lookups and article continuation task-scoped. Reuse existing references and samples; upstream tool mappings do not authorize file writes.
- Remove repeated PowerShell interruption guidance. Ask for executable-header bytes only when they are neither supplied nor accessible.
- Resume spending pauses with one notice that preserves the current mode, permissions, and response language without approving a plan or additional actions.
- Display the managed workspace folder as Default and add regression coverage for prompt ownership, reference routing, result delivery, and recovery notices.

## v0.1.1

- Show composer completions inline. Tab accepts a suggestion into the draft; Escape dismisses it. Suggestions never send a message automatically.
- Suggest a follow-up question after a reply completes when the composer is empty. Ignore failed or interrupted turns, cancel stale requests, and avoid repeated requests for a dismissed suggestion.
- Pause draft completions during IME composition and preserve provider error codes and diagnostics in RPC failures and Session records.
- Use full npm package names and concise capability summaries throughout the extension list. Complete missing metadata exports and remove the overall introduction from extension detail headers.

- Ship one prebuilt DSH-installable Release tarball with private internal plugins included.
- Include RTK and terminal UI in the main bundle; remove the startup animation plugin and its source.
- Build and package in CI without running tests; version tags publish the installable archive and checksums.

Custom model providers must declare their supported reasoning efforts and wire protocol correctly for autocomplete to request reasoning off. See the [interactions configuration notes](packages/interactions/README.md).
