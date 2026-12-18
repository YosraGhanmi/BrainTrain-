import { test } from 'node:test';
import assert from 'node:assert/strict';
import { videoBitrateFor } from '../../lib/course-video';

test('one minute gets about 1.1 Mbps of video', () => {
  assert.equal(videoBitrateFor(60), Math.floor((9 * 1024 * 1024 * 8 * 0.95) / 60) - 96_000);
});

test('short clips are capped', () => assert.equal(videoBitrateFor(5), 2_500_000));

test('unknown duration uses the cap', () => assert.equal(videoBitrateFor(0), 2_500_000));

test('three minutes is the limit', () => {
  assert.ok((videoBitrateFor(180) ?? 0) > 0);
  assert.equal(videoBitrateFor(180.5), null);
});
