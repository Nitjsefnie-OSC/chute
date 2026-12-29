// Writes the manifest through which the webOS Homebrew Channel's catalog finds a release:
//   node scripts/homebrew-manifest.mjs <ipk> <manifest>   (from the repository root)
// Exits non-zero, and writes nothing, for a missing .ipk or one of another app or version.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf-8'));

function homebrewManifest(ipk) {
  const { id, version, type, title } = readJson('public/appinfo.json');
  const { description } = readJson('package.json');
  // JSON.stringify would leave the field out without a word.
  if (!description) throw new Error('package.json has no description');
  const ipkUrl = basename(ipk);
  const expected = `${id}_${version}_all.ipk`;
  if (ipkUrl !== expected) throw new Error(`the .ipk is ${ipkUrl}, appinfo.json needs ${expected}`);
  return {
    id,
    version,
    type,
    title,
    appDescription: description,
    iconUri: 'https://raw.githubusercontent.com/Thazzr/chute/main/public/largeIcon.png',
    sourceUrl: 'https://github.com/Thazzr/chute',
    rootRequired: false,
    // Relative: the .ipk lies beside the manifest in the release.
    ipkUrl,
    ipkHash: { sha256: createHash('sha256').update(readFileSync(ipk)).digest('hex') },
  };
}

const [ipk, out] = process.argv.slice(2);
try {
  writeFileSync(out, `${JSON.stringify(homebrewManifest(ipk), null, 2)}\n`);
  console.log(`Homebrew manifest written: ${out}`);
} catch (error) {
  console.error(`Homebrew manifest failed: ${error.message}`);
  process.exitCode = 1;
}
