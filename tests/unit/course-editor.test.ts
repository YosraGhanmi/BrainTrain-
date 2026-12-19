import { test } from 'node:test';
import assert from 'node:assert/strict';
import { skillLines } from '../../lib/course-editor';

const skills = [
  { en: 'Build a robot', fr: 'Construire un robot' },
  { en: 'Use sensors', fr: '' },
  { en: '', fr: '' },
  { en: '  Program   moves ', fr: 'Programmer' },
];

test('each language gets one line per skill, in the same order', () => {
  assert.equal(skillLines(skills, 'en'), 'Build a robot\nUse sensors\nProgram moves');
  assert.equal(skillLines(skills, 'fr'), 'Construire un robot\nUse sensors\nProgrammer');
});

test('a skill empty in both languages is dropped', () => {
  assert.equal(skillLines([{ en: ' ', fr: '' }], 'en'), '');
});
