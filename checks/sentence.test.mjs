import test from 'node:test';
import assert from 'node:assert/strict';
import { originalRules } from './original.mjs';
import { same, sameShape, dice } from './compare.mjs';
import { sentences, slips } from './sentences.mjs';
import { NOW, anyDay } from './inputs.mjs';
import sentence from '../shared/sentence.js';

const old = originalRules().parse, d = dice(52), clean = sentences(d, 1500), text = [...clean, ...clean.map((s) => slips(d, s))];

test('sentence: offers exactly what the original offered', () => sameShape(old, sentence));
test('sentence: understands the same sentences', () => {
  const { tried, errors } = same(old, sentence, 'parse', text.map((s) => [s, { now: d.pick(NOW), defaultDate: d.chance(0.3) ? anyDay(d) : undefined }]));
  assert.deepEqual(errors, []); assert.ok(tried >= 3000);
  /* the inputs must really reach the rules: days, times, lengths and repeats all have to turn up */
  const got = clean.flatMap((s) => sentence.parse(s, { now: NOW[0] }));
  for (const k of ['date', 'time', 'dur', 'repeat']) assert.ok(got.filter((x) => x[k] != null).length > 200, k + ' was hardly tested');
});
test('sentence: splits lists the same way', () => { same(old, sentence, 'segments', text.map((s) => [s])); same(old, sentence, 'unlist', text.map((s) => [s])); });
test('sentence: reads a day or time the same way', () => { same(old, sentence, 'when', [...['7', '730', '7.30', '19:30', '6pm', 'tomorrow', 'fri 6', 'next week', 'noon', '', null, 'zzz', '25', '31 feb'], ...d.many(600, () => d.pick(text))].map((s) => [s, { now: d.pick(NOW) }])); });
test('sentence: reads lengths and amounts the same way', () => {
  same(old, sentence, 'length', ['45', '1:30', '1h 30', '1.5 h', '90 min', 'half an hour', 'an hour', '2 hours and 5 minutes', '0', '-5', '', null, 'abc', '99h', '1,5h'].map((s) => [s]));
  same(old, sentence, 'amount', ['250', '1,000', '1,5 l', '.5 l', '2 cups', '8 oz', '3 glasses', 'one', '', null, '10 cl', '1.234,5'].flatMap((s) => ['ml', 'oz', 'l', undefined].map((u) => [s, u])));
  same(old, sentence, 'waterMl', d.many(200, () => [{ n: d.upTo(10), unit: d.pick(['glass', 'cup', 'bottle', 'ml', 'oz', 'l']) }, d.pick(['ml', 'oz'])]));
  same(old, sentence, 'parseWater', ['drank 2 glasses', 'had 500 ml', 'drank water', 'just drank a bottle', 'had lunch', 'drank 1.5 l of water today', 'had 2 cups of tea', ''].map((s) => [s]));
});
test('sentence: reads goals the same way', () => { same(old, sentence, 'goal', ['Read 24 books', 'Save \u20b966,795', 'Save $5,000 by June', 'Run 500 km', 'Top 10% of class', 'Learn guitar', 'Lose 5kg', 'In 2027 read 12 books', '', null, 'Do 3x100 pushups', ...clean.slice(0, 300)].map((s) => [s])); });
test('sentence: joins two versions of a text the same way', () => { same(old, sentence, 'joinTexts', d.many(500, () => { const b = d.pick(clean); return [b, d.chance(0.5) ? b + ' more' : slips(d, b), d.chance(0.5) ? 'before ' + b : slips(d, b)]; })); });
