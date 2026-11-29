import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entryScript, isNewBuild } from '../../src/lib/appVersion.ts';

test('the entry script is read from a page; dev pages have none', () => {
  assert.equal(entryScript('<script type="module" crossorigin src="/assets/index-BNqXxqjK.js"></script>'), 'assets/index-BNqXxqjK.js');
  assert.equal(entryScript('<script type="module" src="/src/main.tsx"></script>'), null);
});

test('a new build is announced only when both are known and differ', () => {
  assert.equal(isNewBuild('assets/index-a.js', 'assets/index-b.js'), true);
  assert.equal(isNewBuild('assets/index-a.js', 'assets/index-a.js'), false);
  assert.equal(isNewBuild(null, 'assets/index-b.js'), false);
  assert.equal(isNewBuild('assets/index-a.js', null), false);
});
