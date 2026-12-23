import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ageInYears } from './format.ts';
import { athleteSchema, coachSchema, readForm, readGuardians, readMembers } from './member-form.ts';

const today = '2026-12-23';
const form = (pairs: [string, string][]) => {
	const data = new FormData();
	for (const [name, value] of pairs) data.append(name, value);
	return data;
};
const athlete = (changes: Record<string, string> = {}) =>
	readForm(
		athleteSchema(today),
		form(
			Object.entries({
				fullName: 'Budi',
				birthDate: '2016-05-01',
				gender: 'L',
				joinedAt: today,
				teamId: '',
				...changes
			})
		)
	);
const guardian = (id: string, name: string, relation: string, phone = '', email = '') =>
	Object.entries({ id, name, relation, phone, email }).map(
		([k, v]) => [`wali-${k}`, v] as [string, string]
	);

test('pelatih: kontak boleh kosong, isian salah ditolak, status bawaan aktif', () => {
	const ok = readForm(coachSchema, form([['name', ' Ani ']]));
	assert.deepEqual(ok.data, { name: 'Ani', phone: null, email: null, specialty: null, status: 'aktif' });
	const bad = readForm(coachSchema, form([['phone', 'abc'], ['email', 'x'], ['status', 'z']]));
	assert.deepEqual(Object.keys(bad.errors ?? {}), ['name', 'phone', 'email', 'status']);
	assert.equal(readForm(coachSchema, form([['name', 'A'], ['phone', '+62 812-3456-7890']])).errors, null);
});

test('anak: tanggal lahir dan bergabung diperiksa', () => {
	assert.equal(athlete().errors, null);
	assert.deepEqual(Object.keys(athlete({ birthDate: '2027-01-01' }).errors ?? {}), ['birthDate']);
	assert.deepEqual(Object.keys(athlete({ birthDate: '' }).errors ?? {}), ['birthDate']);
	assert.deepEqual(Object.keys(athlete({ joinedAt: '2016-04-30' }).errors ?? {}), ['joinedAt']);
	assert.deepEqual(Object.keys(athlete({ fullName: '', gender: '', joinedAt: '1' }).errors ?? {}), [
		'fullName',
		'gender',
		'joinedAt'
	]);
});

test('wali: baris kosong diabaikan, baris kosong berid dihapus, galat menempel di barisnya', () => {
	const ok = readGuardians(
		form([...guardian('', '', ''), ...guardian('w1', '', ''), ...guardian('', 'Ibu Budi', 'ibu')])
	);
	assert.equal(ok.errors, null);
	assert.deepEqual(ok.remove, ['w1']);
	assert.deepEqual(ok.save.map((g) => g.name), ['Ibu Budi']);

	const bad = readGuardians(form([...guardian('', 'A', 'ayah'), ...guardian('', '', '', '0812')]));
	assert.deepEqual(bad.errors?.map((e) => Object.keys(e)), [[], ['name', 'relation', 'phone']]);
	assert.equal(readGuardians(form([])).errors, null);
	const many = form(Array.from({ length: 6 }, () => guardian('', 'A', 'ayah')).flat());
	assert.match(readGuardians(many).errors?.[0].name ?? '', /Paling banyak 5/);
});

test('anggota: hanya perubahan yang dikirim', () => {
	const members = readMembers(
		form([['semula', 'a'], ['semula', 'b'], ['anggota', 'b'], ['anggota', 'c']])
	);
	assert.deepEqual(members, { checked: ['b', 'c'], added: ['c'], removed: ['a'] });
});

test('umur bertambah tepat di hari ulang tahun', () => {
	assert.equal(ageInYears('2016-12-24', today), 9);
	assert.equal(ageInYears('2016-12-23', today), 10);
});
