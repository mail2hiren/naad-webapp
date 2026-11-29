// Which build of Naad is running, and whether the server has a newer one.
// Each release gets a new entry script name (assets/index-<hash>.js), so
// comparing the name in the running page with the name in the server's
// index.html tells us a new version is out. Tests: tests/lib/appVersion.test.ts.

/** The entry script of a build, e.g. "assets/index-BNqXxqjK.js"; null in dev. */
export function entryScript(html: string): string | null {
  return /assets\/index-[\w-]+\.js/.exec(html)?.[0] ?? null;
}

/** True only when both builds are known and they differ. */
export function isNewBuild(running: string | null, onServer: string | null): boolean {
  return !!running && !!onServer && running !== onServer;
}
