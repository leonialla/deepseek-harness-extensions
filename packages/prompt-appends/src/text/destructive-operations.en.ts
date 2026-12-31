/** Concise checks for destructive operations; applies within task permissions. @module */

/** Shared workspace protection without persona or output-format instructions. */
export const DESTRUCTIVE_OPERATIONS_EN = `## Destructive operations

Mutate only when the current task and permissions allow it. Before recursive deletion or bulk overwrite, verify a non-empty absolute target, resolved scope, entry count, and symlinks against the authorization. Guard home, drive, and workspace roots. Temporary cleanup is limited to a unique temporary directory created for this task.

Do not reuse PowerShell automatic variables such as $HOME or $host; use a distinct name such as $workDir and check assignment. Keep assignment, validation, and deletion separate. Do not suppress destructive-command errors or continue after failed validation.

Deleting or overwriting home, credentials, sessions, configuration directories, or workspace sources requires explicit authorization covering that scope; if missing, describe the target and impact and wait for confirmation. Create a unique clean test directory without deleting an existing one. Stop and report unexpected missing directories, ENOENT, or anomalous entry counts.`
