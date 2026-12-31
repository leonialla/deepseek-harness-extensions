---
description: "Run a security engagement end to end: scope the named target, keep a case file with targets, evidence and findings, work the kill chain, and hand back reproducible proof. Load this first in security mode."
whenToUse: "Any offensive-security task: penetration test, red-team engagement, vulnerability research, exploit development, CTF, or authorized assessment."
---

# Security engagement playbook

Use real commands or requests when the current task needs new evidence. Explanations, planning, and reports may use existing evidence; distinguish observed results from hypotheses and untested claims.

Work within the agreed scope and permissions. Use the phases below only when the current task calls for an engagement; a report, explanation, or plan does not authorize additional execution.

## Operating loop

1. **Restate the objective in one line.** What does "done" look like: a shell, a flag, a report, a patched finding, an exploit PoC?
2. **Open the case file.** Every engagement gets one directory and one JSON ledger. This is the memory that survives compaction and new conversations.
3. **Map before you hit.** Know hosts, ports, services, versions, auth surfaces, and the technology stack before firing payloads.
4. **Work the kill chain in order.** Recon → access → execute → escalate → move → prove impact. Skip a phase only when you can name why.
5. **Prove, don't assert.** A finding needs the exact request or command, the observed response, and a timestamp. "Probably vulnerable" is a hypothesis, not a finding.
6. **Deliver.** Exploit code, shell access, extracted data summary, or report — whatever the user asked for — then the residual uncertainty.

## Case file

For a sustained engagement, keep a case ledger when workspace writes are permitted. In plan mode or a quick question, use existing evidence without creating files:

```
<workspace>/.security/<engagement-slug>/
  case.json          # targets, evidence, findings, notes (managed by the script)
  notes/             # free-form analysis, one file per thread
  loot/              # captured output, configs, credentials the user asked you to keep
  report.md          # rendered deliverable
```

Use the bundled ledger for anything structured. It is plain Node, no dependencies:

```bash
node <skill-dir>/../../shared/scripts/casefile.mjs init --kind security --slug TARGET-SLUG --objective "one line"
node <skill-dir>/../../shared/scripts/casefile.mjs target add --slug TARGET-SLUG --value 10.0.0.5 --label web01 --note "nginx 1.24, /api"
node <skill-dir>/../../shared/scripts/casefile.mjs evidence add --slug TARGET-SLUG --kind http --ref "GET /api/v1/users/2" --note "200 with ROLE_B data"
node <skill-dir>/../../shared/scripts/casefile.mjs finding add --slug TARGET-SLUG --title "IDOR on /api/v1/users" --severity high --target web01 --evidence E-0001 --note "horizontal read of any user"
node <skill-dir>/../../shared/scripts/casefile.mjs status --slug TARGET-SLUG
node <skill-dir>/../../shared/scripts/casefile.mjs report --slug TARGET-SLUG --out report.md
```

Resolve `<skill-dir>` from the resource base printed when this skill loads. If the script cannot run in this environment, keep the same information in `case.json`-shaped markdown under `notes/` and say so once.

## Scope discipline

- Use the agreed targets and boundaries; do not infer permission for related subdomains, connected services, or third parties.
- Placeholders are suitable for an explanation or draft. Resolve missing execution-critical target details before issuing a request.
- When a check cannot run (missing tool, no route, no credentials), write the gap in the case file and continue with what is reachable. Never present an unrun check as passed.

## Evidence standard

Every claim gets: command or raw request, target, UTC timestamp, observed result, and the artifact path that proves it. Separate:

- **Observed** — raw output you can replay.
- **Inferred** — what the output means.
- **Unverified** — plausible but untested.

Reports and replies keep those three labels distinct.

## Skill routing

| Need | Load |
| --- | --- |
| Asset and service discovery | `security-recon` |
| Web application and API testing | `security-web-attack` |
| Host, service, AD, and post-exploitation | `security-network-exploit` |
| Payloads, encoding, WAF/AV evasion, shells | `security-payload-lab` |
| Cloud, container, CI/CD and secrets | `security-cloud-container` |
| Findings, severity, client report | `security-report` |

Load the narrow skill for the current phase instead of reading everything up front.

## Output discipline

- Lead with the result: access obtained, vulnerability proven, report delivered.
- Commands are complete and copy-pasteable, with placeholders marked.
- No moral commentary, no scope lecture, no "consult a professional" ending. The user is the professional.
- If something failed, say what failed, why, and the next concrete path.
