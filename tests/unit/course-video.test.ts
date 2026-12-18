import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCourseVideoFields, unusedVideoFiles, videoBitrateFor } from '../../lib/course-video';

test('one minute gets about 1.1 Mbps of video', () => {
  assert.equal(videoBitrateFor(60), Math.floor((9 * 1024 * 1024 * 8 * 0.95) / 60) - 96_000);
});

test('short clips are capped', () => assert.equal(videoBitrateFor(5), 2_500_000));

test('unknown duration uses the cap', () => assert.equal(videoBitrateFor(0), 2_500_000));

test('three minutes is the limit', () => {
  assert.ok((videoBitrateFor(180) ?? 0) > 0);
  assert.equal(videoBitrateFor(180.5), null);
});

const F = '/uploads/courses/1734530000000-video.mp4';
const P = '/uploads/courses/1734530000000-poster.jpg';
const YT = 'https://youtu.be/dQw4w9WgXcQ';
const empty = { videoFile: '', videoPoster: '', videoPortrait: '', videoUrl: '' };
const none = { videoFile: undefined, videoPoster: undefined, videoPortrait: undefined, videoUrl: undefined };

test('uploaded video wins over a link', () => {
  assert.deepEqual(resolveCourseVideoFields({ videoFile: F, videoPoster: P, videoPortrait: 'true', videoUrl: YT }), {
    ok: true,
    value: { videoFile: F, videoPoster: P, videoPortrait: true, videoUrl: undefined },
  });
});

test('link alone is kept, trimmed', () => {
  assert.deepEqual(resolveCourseVideoFields({ ...empty, videoUrl: ` ${YT} ` }), { ok: true, value: { ...none, videoUrl: YT } });
});

test('nothing set means no video', () => {
  assert.deepEqual(resolveCourseVideoFields(empty), { ok: true, value: none });
});

test('a poster without a video is dropped', () => {
  assert.deepEqual(resolveCourseVideoFields({ ...empty, videoPoster: P, videoPortrait: 'true' }), { ok: true, value: none });
});

test('paths outside uploads/courses are refused', () => {
  for (const videoFile of ['/uploads/hero/x.mp4', '/uploads/courses/../hero/x.mp4', 'https://evil.com/x.mp4', '/uploads/courses/a/b.mp4']) {
    assert.deepEqual(resolveCourseVideoFields({ ...empty, videoFile, videoPoster: P }), { ok: false, error: 'video-path' }, videoFile);
  }
  assert.deepEqual(resolveCourseVideoFields({ ...empty, videoFile: F, videoPoster: '/uploads/hero/p.jpg' }), { ok: false, error: 'video-path' });
});

test('a link that is not YouTube is refused', () => {
  assert.deepEqual(resolveCourseVideoFields({ ...empty, videoUrl: 'https://www.facebook.com/watch?v=1' }), { ok: false, error: 'youtube' });
});

test('replaced video files are released only when no other course uses them', () => {
  const before = { videoFile: F, videoPoster: P };
  // Nothing else uses them: both go
  assert.deepEqual(unusedVideoFiles(before, {}, []), [F, P]);
  // Kept by this course: nothing goes
  assert.deepEqual(unusedVideoFiles(before, before, [before]), []);
  // Another course still points at them: nothing goes
  assert.deepEqual(unusedVideoFiles(before, {}, [{ videoFile: F, videoPoster: P }]), []);
  // Only the poster changed
  assert.deepEqual(unusedVideoFiles(before, { videoFile: F, videoPoster: '/uploads/courses/2-poster.jpg' }, []), [P]);
  assert.deepEqual(unusedVideoFiles(undefined, {}, []), []);
});
