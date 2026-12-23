import assert from 'node:assert/strict';
import { test } from 'node:test';
import { levelsError, parseLevels } from './levels.ts';

test('jenjang dari daftar, rentang, atau bawaan', () => {
	assert.deepEqual(parseLevels(' Pemula,  Mahir , ,Pemula'), ['Pemula', 'Mahir']);
	assert.deepEqual(parseLevels('Level 1-3'), ['Level 1', 'Level 2', 'Level 3']);
	assert.deepEqual(parseLevels('2 - 3'), ['2', '3']);
	for (const empty of [null, '', ' , ']) assert.equal(parseLevels(empty).length, 5);
});

test('jenjang yang terlalu sedikit, banyak, atau panjang ditolak', () => {
	assert.equal(levelsError(''), null);
	assert.equal(levelsError('Level 1-10'), null);
	assert.match(levelsError('Pemula') ?? '', /minimal dua/);
	assert.match(levelsError('Level 5-1') ?? '', /minimal dua/);
	assert.match(levelsError('Level 1-900') ?? '', /Paling banyak/);
	assert.match(levelsError(`A, ${'b'.repeat(41)}`) ?? '', /paling panjang/);
});
