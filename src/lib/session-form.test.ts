import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSessionValues, validateSession, type SessionValues } from './session-form.ts';

const valid: SessionValues = {
	teamId: 'u10',
	coachId: '',
	title: '  Passing  ',
	date: '2026-12-24',
	startTime: '07:00',
	endTime: '08:30',
	location: '',
	note: ' '
};
const errorsFor = (patch: Partial<SessionValues>) =>
	Object.keys(validateSession({ ...valid, ...patch }).errors ?? {});

test('jadwal sah: teks dirapikan, kolom opsional jadi null', () => {
	assert.deepEqual(validateSession(valid).data, {
		...valid,
		title: 'Passing',
		coachId: null,
		location: null,
		note: null
	});
});

test('jadwal tidak sah: tiap kolom punya pesan', () => {
	const empty = readSessionValues(new FormData());
	assert.deepEqual(Object.keys(validateSession(empty).errors ?? {}).sort(), [
		'date',
		'endTime',
		'startTime',
		'teamId',
		'title'
	]);
	assert.deepEqual(errorsFor({ date: '2026-02-30' }), ['date']);
	assert.deepEqual(errorsFor({ startTime: '24:00' }), ['startTime']);
	assert.deepEqual(errorsFor({ title: 'a'.repeat(101) }), ['title']);
	assert.deepEqual(errorsFor({ note: 'a'.repeat(501) }), ['note']);
});

test('jam selesai harus setelah jam mulai, juga saat kolom lain salah', () => {
	assert.deepEqual(errorsFor({ endTime: '07:00' }), ['endTime']);
	assert.deepEqual(errorsFor({ title: '', endTime: '06:00' }).sort(), ['endTime', 'title']);
});
