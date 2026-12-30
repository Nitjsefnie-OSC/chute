// Fails when a feature since the last normal release is neither in the user guide (wiki/) nor noted as
// one that needs no text. It fetches the history and the tags when the clone is shallow, as in CI.
//
//   node scripts/release-guide.mjs <tag>   the release of this tag, whether the tag exists yet or not
//   node scripts/release-guide.mjs ""      the pull request whose merge commit is checked out: a release
//                                          when it raises the version to one that has no tag
//
// A `feat` commit is covered when it changes a page of the guide itself, or when any commit of the
// release has a line `Guide: <sha> <page or reason>` in its body that names it.
import { execFileSync } from 'node:child_process';

const PAGES = ['wiki/guide', 'wiki/help', 'wiki/index.md'];

const git = (...args) => execFileSync('git', args, { encoding: 'utf-8' }).trim();
const versionAt = (commit) => JSON.parse(git('show', `${commit}:package.json`)).version;

/** The tag of the release to check; undefined for a pull request that releases nothing. */
function findRelease(named) {
  const version = versionAt('HEAD');
  if (!named && version === versionAt('HEAD^1')) return undefined;
  // The tags on the history come with it.
  if (git('rev-parse', '--is-shallow-repository') === 'true')
    git('fetch', '--quiet', '--unshallow', '--filter=blob:none', 'origin');
  if (named) return named;
  // Taking back a release that failed lowers the version to one that is out.
  const tag = `v${version}`;
  return git('tag', '--list', tag) ? undefined : tag;
}

/** The features since the tag `previous` that nothing covers. */
function findMissing(previous) {
  const range = `${previous}..HEAD`;
  const log = git('log', '--no-merges', '--format=%H %h %s', range);
  const features = [...log.matchAll(/^(?<sha>\S+) (?<short>\S+) (?<subject>feat\b.*)$/gim)].map(
    ({ groups }) => groups,
  );
  // The "<" keeps out a line that was copied from below and not filled in.
  const notes = git('log', '--format=%b', range).matchAll(/^Guide: +([0-9a-f]{7,40}) +[^\s<]/gm);
  const noted = [...notes]
    .map(([, sha]) => features.filter((feature) => feature.sha.startsWith(sha)))
    .filter((named) => named.length === 1)
    .flat();
  const changesPages = ({ sha }) =>
    git('diff-tree', '-r', '--no-commit-id', '--name-only', sha, '--', ...PAGES) !== '';
  return features.filter((feature) => !noted.includes(feature) && !changesPages(feature));
}

const tag = findRelease(process.argv[2]);
if (tag) {
  // A tag that was pushed with its commit is on HEAD already, and git fails when there is no other.
  const previous = git(
    ...['describe', '--tags', '--abbrev=0', '--match=v*', '--exclude=*-*', `--exclude=${tag}`],
    'HEAD',
  );
  const missing = findMissing(previous);
  if (missing.length > 0) {
    console.error(`Features of ${tag} (since ${previous}) that the user guide says nothing about:`);
    for (const { short, subject } of missing)
      console.error(`  - ${short} ${subject}\n    Guide: ${short} <page or reason>`);
    console.error(
      `Change ${PAGES.join(', ')} in the feature's own commit, or add the line under it, filled in, to the body of a commit of this release.`,
    );
    process.exitCode = 1;
  } else console.log(`Guide check ok for ${tag}, counted from ${previous}`);
} else console.log('No new version: nothing to check');
