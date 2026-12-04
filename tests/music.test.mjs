import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromaticHeight, generateQuestion, germanName, keyAlteration, keys, letters, quickKeys } from '../src/music.ts';

test('Je 15 Dur- und Molltonarten mit den richtigen Vorzeichen und Schnellwahlen', () => {
  assert.equal(new Set(keys.map(({ id }) => id)).size, 30);
  assert.equal(quickKeys('major').length, 15);
  assert.equal(quickKeys('minor').length, 15);
  assert.equal(quickKeys('simple').length, 10);
  assert.equal(quickKeys('all').length, 30);
  const fixtures = [
    ['Cb', 'bbbbbbb'], ['C#', '#######'], ['F#', '######-'], ['Gb', 'bbb-bbb'],
    ['Bb', '--b---b'], ['G', '---#---'], ['D', '#--#---'], ['Am', '-------'],
    ['Ebm', 'bbb-bbb'], ['A#m', '#######'],
  ];
  for (const [id, expected] of fixtures) {
    const key = keys.find((candidate) => candidate.id === id);
    assert.equal(letters.map((letter) => ({ '-1': 'b', 0: '-', 1: '#' })[keyAlteration(key, letter)]).join(''), expected, id);
  }
});

test('Deutsche Notennamen, Oktavgrenze und enharmonische Schreibweise', () => {
  assert.equal(germanName('B', 0), 'H');
  assert.equal(germanName('B', -1), 'B');
  assert.equal(germanName('B', 1), 'His');
  assert.equal(germanName('E', -1), 'Es');
  assert.notEqual(germanName('F', 1), germanName('G', -1));
  assert.equal(chromaticHeight({ letter: 'F', octave: 4, alteration: 1 }), chromaticHeight({ letter: 'G', octave: 4, alteration: -1 }));
  assert.equal(chromaticHeight({ letter: 'B', octave: 3, alteration: 1 }), chromaticHeight({ letter: 'C', octave: 4, alteration: 0 }));
});

test('Vier eindeutige Optionen in jeder Tonart und beiden Schlüsseln', () => {
  let seed = 17;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const accidentals = new Set();
  for (const key of keys) {
    for (const clef of ['treble', 'bass']) {
      for (let repetition = 0; repetition < 40; repetition++) {
        const question = generateQuestion([key], [clef], random);
        assert.equal(question.clef, clef);
        assert.equal(new Set(question.options).size, 4);
        assert.equal(question.options.filter((name) => name === question.correct).length, 1);
        assert.equal(question.correct, germanName(question.note.letter, question.note.alteration));
        if (!question.accidental) assert.equal(question.note.alteration, keyAlteration(key, question.note.letter));
        accidentals.add(question.accidental);
      }
    }
  }
  assert.deepEqual(accidentals, new Set(['']));
});

const scaleFixtures = {
  Cb: 'Ces Des Es Fes Ges As B', Gb: 'Ges As B Ces Des Es F', Db: 'Des Es F Ges As B C',
  Ab: 'As B C Des Es F G', Eb: 'Es F G As B C D', Bb: 'B C D Es F G A',
  F: 'F G A B C D E', C: 'C D E F G A H', G: 'G A H C D E Fis', D: 'D E Fis G A H Cis',
  A: 'A H Cis D E Fis Gis', E: 'E Fis Gis A H Cis Dis', B: 'H Cis Dis E Fis Gis Ais',
  'F#': 'Fis Gis Ais H Cis Dis Eis', 'C#': 'Cis Dis Eis Fis Gis Ais His',
  Abm: 'As B Ces Des Es Fes Ges', Ebm: 'Es F Ges As B Ces Des', Bbm: 'B C Des Es F Ges As',
  Fm: 'F G As B C Des Es', Cm: 'C D Es F G As B', Gm: 'G A B C D Es F',
  Dm: 'D E F G A B C', Am: 'A H C D E F G', Em: 'E Fis G A H C D',
  Bm: 'H Cis D E Fis G A', 'F#m': 'Fis Gis A H Cis D E', 'C#m': 'Cis Dis E Fis Gis A H',
  'G#m': 'Gis Ais H Cis Dis E Fis', 'D#m': 'Dis Eis Fis Gis Ais H Cis', 'A#m': 'Ais His Cis Dis Eis Fis Gis',
};

test('Unabhängige Tonleitern prüfen jeden Ton, Oktavumfang, Vorzeichnung und Antwortvorrat', () => {
  assert.equal(keys.length, Object.keys(scaleFixtures).length);
  for (const key of keys) for (const clef of ['treble', 'bass']) {
    const expected = new Set(scaleFixtures[key.id].split(' '));
    const received = new Set();
    const length = clef === 'treble' ? 13 : 15;
    for (let position = 0; position < length; position++) {
      const q = generateQuestion([key], [clef], () => (position + 0.1) / length);
      received.add(q.correct);
      assert.equal(q.accidental, '');
      assert.ok(q.options.every(answer => expected.has(answer)), key.id);
      if (position === 0) assert.equal(q.note.octave, clef === 'treble' ? 4 : 2);
    }
    assert.deepEqual(received, expected, key.id);
  }
});
