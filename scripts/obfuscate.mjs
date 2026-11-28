import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import JavaScriptObfuscator from 'javascript-obfuscator';

const dir = 'dist/assets';

for (const file of readdirSync(dir).filter((f) => f.endsWith('.js') && !f.startsWith('vendor'))) {
  const path = join(dir, file);
  const result = JavaScriptObfuscator.obfuscate(readFileSync(path, 'utf8'), {
    compact: true,
    identifierNamesGenerator: 'hexadecimal',
    stringArray: true,
    stringArrayThreshold: 0.75,
    stringArrayEncoding: ['base64'],
    splitStrings: true,
    splitStringsChunkLength: 8,
    renameGlobals: false,
  });
  writeFileSync(path, result.getObfuscatedCode());
}
