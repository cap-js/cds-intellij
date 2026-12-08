const JAVA_RESERVED_WORDS = new Set([
    'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'const', 'continue',
    'default', 'do', 'double', 'else', 'enum', 'extends', 'final', 'finally', 'float', 'for', 'goto', 'if',
    'implements', 'import', 'instanceof', 'int', 'interface', 'long', 'native', 'new', 'package', 'private',
    'protected', 'public', 'return', 'short', 'static', 'strictfp', 'super', 'switch', 'synchronized', 'this',
    'throw', 'throws', 'transient', 'try', 'void', 'volatile', 'while', 'true', 'false', 'null', '_',
]);

function javaString(value) {
    if (typeof value !== 'string') throw new TypeError('Expected a Java string value');
    return JSON.stringify(value);
}

function javaIdentifier(value) {
    if (typeof value !== 'string' || !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(value) || JAVA_RESERVED_WORDS.has(value)) {
        throw new TypeError(`Invalid Java identifier: ${JSON.stringify(value)}`);
    }
    return value;
}

function javaPrimitive(value) {
    if (typeof value === 'boolean' || typeof value === 'number' && Number.isFinite(value)) {
        return String(value);
    }
    throw new TypeError(`Invalid Java primitive: ${JSON.stringify(value)}`);
}

function javaTextBlock(value) {
    return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function escapeHtml(value) {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

module.exports = { javaString, javaIdentifier, javaPrimitive, javaTextBlock, escapeHtml };
