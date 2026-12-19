// Reads the final message of a Claude Code run from the execution file of
// anthropics/claude-code-action and writes it to a markdown file for the
// Auto-triage workflow (.github/workflows/auto-triage.yml).
//
// The execution file holds the run's messages: a JSON array, a single JSON
// object, or one JSON object per line. The report is the `result` field of
// the last message whose type is "result".
//
// Usage: node .github/scripts/triage-report.mjs <execution-file> <output.md>

import { readFileSync, writeFileSync } from 'node:fs';

const [inputPath, outputPath] = process.argv.slice(2);
const fallback = 'Auto-triage produced no report. See the workflow run log.';

/**
 * @param {string} raw - The execution file's text.
 * @returns {unknown[]} The messages it holds.
 */
function parseMessages(raw) {
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
        return raw
            .split('\n')
            .filter((line) => line.trim().startsWith('{'))
            .flatMap((line) => {
                try {
                    return [JSON.parse(line)];
                } catch {
                    return [];
                }
            });
    }
}

let report = fallback;
try {
    const messages = parseMessages(readFileSync(inputPath, 'utf8').trim());
    const last = messages
        .filter(
            (message) =>
                message?.type === 'result' &&
                typeof message.result === 'string' &&
                message.result.trim() !== ''
        )
        .at(-1);
    if (last) report = last.result.trim();
} catch (error) {
    report = `${fallback} (${error.message})`;
}

writeFileSync(outputPath, `${report}\n`);
