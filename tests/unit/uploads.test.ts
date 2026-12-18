import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// UPLOADS_DIR is read when lib/uploads loads, so set it before importing
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-uploads-'));
process.env.UPLOADS_DIR = dir;

test('deletes a file in an upload folder', async () => {
  const { deleteUpload } = await import('../../lib/uploads');
  fs.mkdirSync(path.join(dir, 'courses'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'courses', 'a.mp4'), 'x');
  deleteUpload('/uploads/courses/a.mp4');
  assert.equal(fs.existsSync(path.join(dir, 'courses', 'a.mp4')), false);
});

test('ignores missing files and paths that leave the folder', async () => {
  const { deleteUpload } = await import('../../lib/uploads');
  fs.writeFileSync(path.join(dir, 'secret.txt'), 'x');
  fs.mkdirSync(path.join(dir, 'hero'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'hero', 'keep.mp4'), 'x');
  assert.doesNotThrow(() => deleteUpload('/uploads/courses/missing.mp4'));
  deleteUpload('/uploads/courses/../secret.txt');
  deleteUpload('/uploads/nope/secret.txt');
  deleteUpload('/uploads/courses/../hero/keep.mp4');
  deleteUpload('https://example.com/uploads/courses/a.mp4');
  deleteUpload('');
  assert.equal(fs.existsSync(path.join(dir, 'secret.txt')), true);
  assert.equal(fs.existsSync(path.join(dir, 'hero', 'keep.mp4')), true);
});

test('uploadExists only for real files inside an upload folder', async () => {
  const { uploadExists } = await import('../../lib/uploads');
  fs.mkdirSync(path.join(dir, 'courses'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'courses', 'here.mp4'), 'x');
  assert.equal(uploadExists('/uploads/courses/here.mp4'), true);
  assert.equal(uploadExists('/uploads/courses/gone.mp4'), false);
  assert.equal(uploadExists('/uploads/courses/../secret.txt'), false);
  assert.equal(uploadExists('/uploads/courses/.'), false);
  assert.equal(uploadExists(''), false);
});
