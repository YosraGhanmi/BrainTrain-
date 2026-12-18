import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseYouTubeUrl, youTubeEmbedUrl, youTubeThumbnailUrl } from '../../lib/youtube';

const ID = 'dQw4w9WgXcQ';

test('watch links', () => {
  assert.deepEqual(parseYouTubeUrl(`https://www.youtube.com/watch?v=${ID}`), { id: ID, short: false });
  assert.deepEqual(parseYouTubeUrl(`https://m.youtube.com/watch?v=${ID}&t=10`), { id: ID, short: false });
  assert.deepEqual(parseYouTubeUrl(`  https://youtube.com/watch?v=${ID}  `), { id: ID, short: false });
});

test('short links, shorts and embeds', () => {
  assert.deepEqual(parseYouTubeUrl(`https://youtu.be/${ID}?si=abc`), { id: ID, short: false });
  assert.deepEqual(parseYouTubeUrl(`https://www.youtube.com/shorts/${ID}`), { id: ID, short: true });
  assert.deepEqual(parseYouTubeUrl(`https://www.youtube.com/embed/${ID}`), { id: ID, short: false });
});

test('anything else is refused', () => {
  for (const url of [
    '',
    'not a url',
    'https://www.facebook.com/watch?v=123',
    'https://www.youtube.com/watch?v=tooShort',
    `https://evil.com/watch?v=${ID}`,
    `javascript:alert(1)//youtu.be/${ID}`,
  ]) {
    assert.equal(parseYouTubeUrl(url), null, url);
  }
});

test('urls', () => {
  assert.equal(youTubeEmbedUrl(ID), `https://www.youtube-nocookie.com/embed/${ID}?autoplay=1&rel=0&playsinline=1`);
  assert.equal(youTubeThumbnailUrl(ID), `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
});
