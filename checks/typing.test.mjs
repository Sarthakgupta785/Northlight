import test from 'node:test';
import { originalRules } from './original.mjs';
import { same, sameShape, dice } from './compare.mjs';
import { sentences, slips } from './sentences.mjs';
import typing from '../shared/typing.js';

const old = originalRules().mend, d = dice(11), text = [...sentences(d, 700), ...sentences(d, 700).map((s) => slips(d, s))];

test('typing: offers exactly what the original offered', () => sameShape(old, typing));
test('typing: finds the same slips', () => { same(old, typing, 'mend', [...text, '', ' ', '\n', '\u20b9500', '12:75 pm'].map((s) => [s])); });
test('typing: compares words the same way', () => { const words = ['friday', 'firday', 'tommorow', 'tomorrow', 'gym', 'gim', 'march', 'marhc', 'at', 'ta', '', 'wednesday', 'wensday']; same(old, typing, 'slip', words.flatMap((a) => words.map((b) => [a, b]))); });
test('typing: puts names back the same way', () => {
  const met = text.map((s) => { const m = typing.mend(s); return [s, m]; });
  same(old, typing, 'release', met.map(([, m]) => [m.text, m.held])); same(old, typing, 'restore', met.map(([, m]) => [m.text, m.fixes, m.held])); same(old, typing, 'guesses', met.map(([s, m]) => [m.text, s, m.fixes]));
});
