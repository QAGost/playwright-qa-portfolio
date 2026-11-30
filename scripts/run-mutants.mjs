#!/usr/bin/env node
// Mutation run for one UI spec: proves its tests can go red.
//
//   node scripts/run-mutants.mjs <spec file> <mutant id> [<mutant id> ...]
//
// 1. Baseline: runs the spec with no mutant. It must be green, or the
//    mutation results mean nothing and the run stops.
// 2. Runs the spec once per mutant (MUTANT=<id>, see
//    fixtures/mutation/mutants.ts) and classifies every test:
//      killed         the mutant changed a response and the test went red (good)
//      survived       the mutant changed a response and the test stayed green
//      not triggered  the test never made the request the mutant breaks
//      RED, not hit   the test failed without the mutant touching it: something
//                     else broke (environment, an earlier step); rerun it alone
//      known defect   a test.fail() test (expected to fail); not judged
//    A survivor can be an "equivalent" mutant that does not change what the
//    test is about; the reviewer decides, with reasons.
// Exit code 1 when any mutant survived, 2 on a usage error or a red baseline.
//
// It edits no file: the mutant is applied through a fixture at run time, so the
// read-only test-reviewer agent can run it. Browser tests only (chromium project).

import { spawnSync } from 'node:child_process';

const HIT = 'mutant-hit';
const [spec, ...ids] = process.argv.slice(2);
if (!spec || ids.length === 0) {
    console.error(
        'Usage: node scripts/run-mutants.mjs <spec file> <mutant id> [...]'
    );
    process.exit(2);
}

function run(mutant) {
    const env = { ...process.env, MUTANT: mutant };
    delete env.CI;
    const out = spawnSync(
        'npx',
        [
            'playwright',
            'test',
            spec,
            '--project=chromium',
            '--reporter=json',
            '--workers=1',
            '--retries=0',
        ],
        {
            env,
            encoding: 'utf8',
            shell: process.platform === 'win32',
            maxBuffer: 64 * 1024 * 1024,
        }
    );
    let report;
    try {
        report = JSON.parse(out.stdout);
    } catch {
        console.error(out.stdout.slice(0, 2000), out.stderr.slice(0, 2000));
        console.error(
            `Could not read the JSON report (MUTANT=${mutant || 'none'}).`
        );
        process.exit(2);
    }
    const tests = [];
    const walk = (suite) => {
        for (const s of suite.suites ?? []) walk(s);
        for (const sp of suite.specs ?? []) {
            if (sp.file.endsWith('.setup.ts')) continue;
            for (const t of sp.tests) {
                const r = t.results.at(-1);
                const notes = [
                    ...(t.annotations ?? []),
                    ...(r?.annotations ?? []),
                ];
                tests.push({
                    title: `${sp.file}:${sp.line} ${sp.title}`,
                    status: r?.status ?? 'skipped',
                    expected: t.expectedStatus,
                    hit: notes.some((a) => a.type === HIT),
                });
            }
        }
    };
    for (const s of report.suites ?? []) walk(s);
    return tests;
}

// A test "passed" when Playwright judged it as expected (covers test.fail()).
const passed = (t) => t.status === t.expected;

const baseline = run('');
const red = baseline.filter((t) => !passed(t) && t.status !== 'skipped');
console.log(
    `Baseline: ${baseline.length - red.length}/${baseline.length} as expected`
);
if (baseline.length === 0 || red.length > 0) {
    for (const t of red) console.log(`  RED  ${t.title} (${t.status})`);
    console.log(
        'Baseline is not green: fix that first; mutation results would mean nothing.'
    );
    process.exit(2);
}

let survived = 0;
for (const id of ids) {
    console.log(`\nMUTANT=${id}`);
    for (const t of run(id)) {
        if (t.status === 'skipped') continue;
        const verdict =
            t.expected === 'failed'
                ? 'known defect'
                : !t.hit
                  ? passed(t)
                      ? 'not triggered'
                      : 'RED, not hit'
                  : passed(t)
                    ? 'SURVIVED'
                    : 'killed';
        if (verdict === 'SURVIVED') survived++;
        console.log(`  ${verdict.padEnd(13)} ${t.title} (${t.status})`);
    }
}
console.log(`\n${survived} survived`);
process.exit(survived > 0 ? 1 : 0);
