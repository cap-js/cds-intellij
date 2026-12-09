const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { afterEach, beforeEach, describe, it } = require('node:test');

const SCRIPTS = resolve(__dirname, '../../sh/release');
let directory;

function run(script, ...args) {
    return spawnSync(join(SCRIPTS, script), args, {
        cwd: directory,
        encoding: 'utf8',
        env: { ...process.env, GITHUB_OUTPUT: join(directory, 'output') },
    });
}

function git(...args) {
    const result = spawnSync('git', args, { cwd: directory, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
}

describe('release scripts', () => {
    beforeEach(() => {
        directory = mkdtempSync(join(tmpdir(), 'cds-release-'));
        writeFileSync(join(directory, 'gradle.properties'), 'pluginVersion = 3.2.0\n');
        git('init', '--quiet');
        git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-qm', 'base');
        git('tag', '3.2.0');
    });
    afterEach(() => rmSync(directory, { recursive: true, force: true }));

    it('rejects arithmetic expressions and malformed versions before writing outputs', () => {
        const result = run('calculate-new-version.sh', '1.x[0].0', '0', '1', '3.2.0');
        assert.notEqual(result.status, 0);
        assert.match(result.stderr, /version/i);
    });

    it('calculates major, minor and patch releases for valid versions', () => {
        const cases = [['1', '3.2.1'], ['2', '3.3.0'], ['3', '4.0.0']];
        cases.forEach(([impact, expected]) => {
            const result = run('calculate-new-version.sh', '3.2.0', '0', impact, '3.2.0');
            assert.equal(result.status, 0, result.stderr);
            assert.match(readFileSync(join(directory, 'output'), 'utf8'), new RegExp(`version=${expected}\n`));
        });
    });

    it('escapes commit text and CDATA terminators in generated HTML', () => {
        git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-qm',
            'fix: preserve <script> & ]]> "quoted" `code`');
        const result = run('generate-changelog.sh', '3.2.0', 'HEAD', '3.2.1');
        assert.equal(result.status, 0, result.stderr);
        const output = readFileSync(join(directory, 'output'), 'utf8');
        assert.match(output, /Preserve &lt;script&gt; &amp; ]]&gt;/);
        assert.doesNotMatch(output, /<script>|]]>/);
        assert.match(output, /changelog<<gh_[a-f0-9]+\n/);
    });

    it('preserves backslashes and newlines when updating plugin notes', () => {
        const file = join(directory, 'plugin.xml');
        writeFileSync(file, '<idea-plugin>\n<change-notes><![CDATA[\nold\n]]></change-notes>\n</idea-plugin>\n');
        const notes = '<p>\\n, \\t, C:\\tools</p>\n<p>next</p>';
        const result = run('update-plugin-xml-changelog.sh', notes, file);
        assert.equal(result.status, 0, result.stderr);
        assert.ok(readFileSync(file, 'utf8').includes(notes));
    });

    it('rejects CDATA terminators and sed replacements without changing files', () => {
        const file = join(directory, 'plugin.xml');
        writeFileSync(file, '<change-notes><![CDATA[\nold\n]]></change-notes>\n');
        assert.notEqual(run('update-plugin-xml-changelog.sh', ']]><evil/>', file).status, 0);
        assert.match(readFileSync(file, 'utf8'), /old/);
        assert.notEqual(run('update-gradle-version.sh', '3.2.1&injected').status, 0);
        assert.equal(readFileSync(join(directory, 'gradle.properties'), 'utf8'), 'pluginVersion = 3.2.0\n');
    });
});
