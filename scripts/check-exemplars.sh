#!/usr/bin/env bash
# check-exemplars.sh — every exemplar the test-standards skill names still exists.
#
# .claude/skills/test-standards/references/exemplars.md points agents at real
# specs and page objects by file and test title (never by line number). A
# renamed file or test would silently send an agent to the wrong example, so
# each table row is checked:
#   1. the backticked file exists in the repository;
#   2. the quoted test title, or the backticked identifier, occurs in that file.
#
# Runs in the Lint workflow (spec edits can break a row) and with the skill
# checks. Exits non-zero on any broken row.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EXEMPLARS="${REPO_ROOT}/.claude/skills/test-standards/references/exemplars.md"

if [[ ! -f "${EXEMPLARS}" ]]; then
    echo "SKIP: ${EXEMPLARS#"${REPO_ROOT}"/} not present — nothing to check."
    exit 0
fi

failures=0
rows=0

# Table rows: | Kind | `file` | "title" or the `Identifier` ... |
while IFS='|' read -r _ _kind file_cell test_cell _; do
    file="$(printf '%s' "${file_cell}" | sed -nE 's/.*`([^`]+)`.*/\1/p')"
    [[ -z "${file}" || "${file}" == "File" ]] && continue
    rows=$((rows + 1))

    if [[ ! -f "${REPO_ROOT}/${file}" ]]; then
        echo "MISSING FILE: ${file}"
        failures=$((failures + 1))
        continue
    fi

    needle="$(printf '%s' "${test_cell}" | sed -nE 's/.*"([^"]+)".*/\1/p')"
    [[ -z "${needle}" ]] && needle="$(printf '%s' "${test_cell}" | sed -nE 's/.*`([^`]+)`.*/\1/p')"
    if [[ -z "${needle}" ]]; then
        echo "NO TEST NAMED: row for ${file} names neither a \"title\" nor an \`identifier\`"
        failures=$((failures + 1))
    elif ! grep -qF -- "${needle}" "${REPO_ROOT}/${file}"; then
        echo "MISSING TEST: \"${needle}\" not found in ${file}"
        failures=$((failures + 1))
    fi
done < <(grep -E '^\| ' "${EXEMPLARS}")

if [[ "${rows}" -eq 0 ]]; then
    echo "ERROR: no exemplar rows found in ${EXEMPLARS#"${REPO_ROOT}"/}"
    exit 1
fi

if [[ "${failures}" -gt 0 ]]; then
    echo "Exemplars: ${failures} broken row(s) of ${rows}. Update the table in ${EXEMPLARS#"${REPO_ROOT}"/}."
    exit 1
fi

echo "Exemplars OK: ${rows} row(s), every file and test found."
