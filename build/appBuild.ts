import { execFileSync } from 'node:child_process';

/**
 * The version as people read it. `nightly` is the variable NIGHTLY that the gate sets: "true" adds
 * the UTC day and the commit of the checkout, "false" and a build outside the gate add nothing.
 * Anything else is a broken workflow and fails the build, as git does without a commit.
 */
export function appBuild(version: string, nightly: string | undefined): string {
  if (nightly === undefined || nightly === 'false') return version;
  if (nightly !== 'true') throw new Error(`NIGHTLY is "${nightly}", not "true" or "false"`);
  const head = execFileSync('git', ['log', '-1', '--date=format-local:%Y%m%d', '--format=%cd.%H'], {
    encoding: 'utf-8',
    env: { ...process.env, TZ: 'UTC' },
  });
  return `${version}+nightly.${head.slice(0, 'YYYYMMDD.1234567'.length)}`;
}
