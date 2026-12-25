import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ageSpan, courseKey, coursePath, formatHours, sessionLengthSpan, splitStage } from '../../lib/content/station';
import { fillAge, whatsappMessageHref } from '../../lib/contact/whatsapp';

test('a station name splits into its number and its name', () => {
  assert.deepEqual(splitStage('Station 3 · Engineer'), { station: 'Station 3', name: 'Engineer' });
  assert.deepEqual(splitStage('Teens'), { station: 'Teens', name: '' });
});

test('the age span uses an en dash', () => {
  assert.equal(ageSpan(10, 13, '10-13 years'), '10–13');
  assert.equal(ageSpan(null, null, '10-13 ans'), '10–13');
});

test("a course's key drops its age group's slug", () => {
  assert.equal(courseKey('robotique-10-13', '10-13'), 'robotique');
  assert.equal(courseKey('impression-design-3d-10-13', '10-13'), 'impression-design-3d');
  assert.equal(courseKey('robotique', '10-13'), 'robotique');
  assert.equal(courseKey('-10-13', '10-13'), '-10-13');
});

test('courses of a one-page age group link to their tab, others to their own page', () => {
  const groups = [
    { slug: '10-13', singlePage: true },
    { slug: '6-9', singlePage: false },
  ];
  assert.equal(
    coursePath({ slug: 'robotique-10-13', ageGroupSlug: '10-13' }, groups),
    '/courses/10-13?course=robotique#courses',
  );
  assert.equal(coursePath({ slug: 'robotique-6-9', ageGroupSlug: '6-9' }, groups), '/course/robotique-6-9?age=6-9');
  // Summer courses keep their own page
  assert.equal(
    coursePath({ slug: 'summer-10-13', ageGroupSlug: '10-13', summer: true }, groups),
    '/course/summer-10-13?age=10-13',
  );
});

test('the WhatsApp message names the age group, or drops the placeholder', () => {
  const template = 'Hello, I would like to book a free trial class for my child ({age}).';
  assert.equal(fillAge(template, '6-9 years'), 'Hello, I would like to book a free trial class for my child (6-9 years).');
  assert.equal(fillAge(template, null), 'Hello, I would like to book a free trial class for my child.');
  assert.equal(whatsappMessageHref('58 996 112', 'Hi'), 'https://wa.me/21658996112?text=Hi');
  assert.equal(whatsappMessageHref('', 'Hi'), null);
});

test("a station's session length is one value, or the range when its courses differ", () => {
  assert.equal(formatHours(1.5), '1h30');
  assert.equal(sessionLengthSpan([2, 2], 2), '2h');
  assert.equal(sessionLengthSpan([1.5, 2], 2), '1h30–2h');
  assert.equal(sessionLengthSpan([], 2), '2h');
});
