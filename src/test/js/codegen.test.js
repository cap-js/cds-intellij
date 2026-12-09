const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { dirname, join, resolve } = require('node:path');
const { afterEach, beforeEach, describe, it } = require('node:test');

let directory;

function write(relativePath, content) {
    const file = join(directory, relativePath);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
    return file;
}

function execute(command, ...args) {
    return spawnSync(command, args, { cwd: directory, encoding: 'utf8' });
}

describe('Java settings generation', () => {
    beforeEach(() => {
        directory = mkdtempSync(join(tmpdir(), 'cds-codegen-'));
        cpSync(resolve(__dirname, '../../js'), join(directory, 'src/js'), { recursive: true });
    });
    afterEach(() => rmSync(directory, { recursive: true, force: true }));

    it('compiles and preserves schema strings while escaping HTML', () => {
        const key = 'cds.test';
        const value = '"; injected(); \\u0022\n$& $\' \\tools';
        const description = '<img src="file:///tmp/private"> & `code`';
        write('lsp/node_modules/@sap/cds-lsp/schemas/user-settings.json', JSON.stringify({
            properties: {
                [key]: { type: 'string', default: value, enum: [value], markdownDescription: description },
                'cds.numeric': { type: 'integer', default: 0, enum: [0, 1] },
                'cds.boolean': { type: 'boolean', default: false, enum: [false, true] },
            },
        }));
        const file = write('src/main/java/com/sap/cap/cds/intellij/usersettings/CdsUserSettings.java', `
import java.util.Map;
import java.util.LinkedHashMap;
import java.util.Collections;
import java.util.Base64;
import java.util.Arrays;
public class CdsUserSettings {
    private static final Map<String, Object> DEFAULTS;
    static {
    }
    public static String getDescription(String settingKey) {
        return null;
    }
    public static String[] getEnumValues(String settingKey) {
        return null;
    }
    public static boolean hasEnumValues(String settingKey) {
        return false;
    }
    public static String getCategory(String settingKey) {
        return null;
    }
    public static void main(String[] args) {
        if (!Arrays.equals(getEnumValues("cds.numeric"), new String[]{"0", "1"})) throw new AssertionError("numeric enum");
        if (!Arrays.equals(getEnumValues("cds.boolean"), new String[]{"false", "true"})) throw new AssertionError("boolean enum");
        System.out.print(Base64.getEncoder().encodeToString(DEFAULTS.get("cds.test").toString().getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }
}
`);
        const generated = execute(join(directory, 'src/js/usersettings/patchUserSettingsJavaSrc.js'));
        assert.equal(generated.status, 0, generated.stderr);
        const compiled = execute('javac', '-d', directory, file);
        assert.equal(compiled.status, 0, compiled.stderr);
        assert.equal(execute('java', '-cp', directory, 'CdsUserSettings').stdout, Buffer.from(value).toString('base64'));
        assert.match(readFileSync(file, 'utf8'), /&lt;img/);
        assert.doesNotMatch(readFileSync(file, 'utf8'), /<img/);
    });

    it('rejects schema option names that are not Java identifiers before writing source', () => {
        write('src/templates/java/com/sap/cap/cds/intellij/codestyle/CdsCodeStyleSettings.java',
            'public class CdsCodeStyleSettings extends CdsCodeStyleSettingsBase {\n}\n');
        const target = write('src/main/java/com/sap/cap/cds/intellij/codestyle/CdsCodeStyleSettings.java', 'unchanged');
        for (const name of ['valid; injected', 'class', 'null', '_']) {
            write('lsp/node_modules/@sap/cds-lsp/schemas/cds-prettier.json', JSON.stringify({
                properties: { [name]: { type: 'boolean', default: true, label: 'Test', sample: '' } },
            }));
            const result = execute(join(directory, 'src/js/codestyle/patchJavaSrc.js'));
            assert.notEqual(result.status, 0);
            assert.match(result.stderr, /identifier/i);
            assert.equal(readFileSync(target, 'utf8'), 'unchanged');
        }
    });

    it('preserves text block delimiters and replacement tokens in formatting samples', () => {
        const sample = '"""\n\\u0022 $& $\'';
        write('src/main/java/com/sap/cap/cds/intellij/codestyle/CdsCodeStyleSettings.java', '');
        write('lsp/node_modules/@sap/cds-lsp/schemas/cds-prettier.json', JSON.stringify({
            properties: { enabled: { type: 'boolean', default: true, label: 'Test', sample } },
        }));
        write('src/templates/java/com/sap/cap/cds/intellij/codestyle/CdsCodeStyleSettings.java',
            'public class CdsCodeStyleSettings extends CdsCodeStyleSettingsBase {\n}\n');
        const result = execute(join(directory, 'src/js/codestyle/patchJavaSrc.js'));
        assert.equal(result.status, 0, result.stderr);
        const generated = readFileSync(join(directory,
            'src/main/java/com/sap/cap/cds/intellij/codestyle/CdsCodeStyleSettings.java'), 'utf8');
        const expression = generated.match(/public static final String SAMPLE_SRC = ([\s\S]*?);\n\n    static/)[1];
        const file = write('Sample.java', `public class Sample {
    public static final String VALUE = ${expression};
    public static void main(String[] args) {
        System.out.print(java.util.Base64.getEncoder().encodeToString(VALUE.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }
}`);
        const compiled = execute('javac', '-d', directory, file);
        assert.equal(compiled.status, 0, compiled.stderr);
        assert.equal(execute('java', '-cp', directory, 'Sample').stdout, Buffer.from(`${sample}\n`).toString('base64'));
    });
});
