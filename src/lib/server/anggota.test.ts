import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { eq } from 'drizzle-orm';
import type { AthleteInput, GuardianInput } from '../member-form.ts';
import {
	coachChoices,
	getAthlete,
	getSetup,
	getTeam,
	listAthletes,
	listCoaches,
	listTeams,
	saveAthlete,
	saveCoach,
	saveTeam
} from './anggota.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';
import { getTeamOptions } from './jadwal.ts';

const db = await openLocalDatabase();
const none = { added: [], removed: [] };
const noGuardians = { save: [], remove: [] };
const coach = (name: string, status: 'aktif' | 'nonaktif' = 'aktif') => ({
	name,
	phone: null,
	email: null,
	specialty: null,
	status
});
const team = (name: string, coachId: string | null = null) => ({
	name,
	ageGroup: null,
	levelName: null,
	coachId,
	status: 'aktif' as const
});
const athlete = (fullName: string, changes: Partial<AthleteInput> = {}): AthleteInput => ({
	fullName,
	birthDate: '2016-05-01',
	gender: 'L',
	joinedAt: '2026-01-01',
	teamId: null,
	status: 'aktif',
	...changes
});
const guardian = (name: string, id = ''): GuardianInput => ({
	id,
	name,
	relation: 'ibu',
	phone: null,
	email: null
});
const ok = (saved: { id: string | null }) => {
	assert.ok(saved.id, JSON.stringify(saved));
	return saved.id;
};
const teamOf = async (id: string) => (await getAthlete(db, 'merah', id))?.teamId;

before(async () => {
	for (const id of ['merah', 'biru']) {
		await db.insert(s.clubs).values({ id, name: id, sportType: 'futsal', city: 'X' });
	}
});

test('pelatih nonaktif: hilang dari pilihan dan usulan jadwal, tetap ada di kelompoknya', async () => {
	const id = ok(await saveCoach(db, 'merah', null, coach('Ani')));
	const teamId = ok(await saveTeam(db, 'merah', null, team('U-10', id), none));
	assert.deepEqual((await listCoaches(db, 'merah'))[0].teamNames, ['U-10']);
	assert.equal((await getTeamOptions(db, 'merah'))[0].coachId, id);

	ok(await saveCoach(db, 'merah', id, coach('Ani', 'nonaktif')));
	assert.equal((await getTeamOptions(db, 'merah'))[0].coachId, null);
	assert.deepEqual(await coachChoices(db, 'merah', null), []);
	assert.equal((await coachChoices(db, 'merah', id)).length, 1);
	ok(await saveTeam(db, 'merah', teamId, team('U-10', id), none));
	const other = await saveTeam(db, 'merah', null, team('U-11', id), none);
	assert.deepEqual(Object.keys(other.errors ?? {}), ['coachId']);
});

test('kelompok: nama tidak boleh dobel, anggota masuk, pindah, dan keluar', async () => {
	const double = await saveTeam(db, 'merah', null, team('u-10'), none);
	assert.deepEqual(Object.keys(double.errors ?? {}), ['name']);

	const a = ok(await saveAthlete(db, 'merah', null, athlete('A'), noGuardians));
	const b = ok(await saveAthlete(db, 'merah', null, athlete('B'), noGuardians));
	const one = ok(await saveTeam(db, 'merah', null, team('Satu'), { added: [a, b], removed: [] }));
	const two = ok(await saveTeam(db, 'merah', null, team('Dua'), { added: [a], removed: [] }));
	assert.deepEqual([await teamOf(a), await teamOf(b)], [two, one]);

	// "a" sudah pindah ke Dua, jadi mengeluarkannya dari Satu tidak berpengaruh.
	ok(await saveTeam(db, 'merah', one, team('Satu'), { added: [], removed: [a, b] }));
	assert.deepEqual([await teamOf(a), await teamOf(b)], [two, null]);
	const counts = (await listTeams(db, 'merah')).map((t) => [t.name, t.athleteCount]);
	assert.deepEqual(counts, [['Dua', 1], ['Satu', 0], ['U-10', 0]]);
});

test('anak: data dobel ditolak, wali ditambah, diubah, dan dihapus', async () => {
	const id = ok(
		await saveAthlete(db, 'merah', null, athlete('Budi'), {
			save: [guardian('Ibu'), guardian('Bapak')],
			remove: []
		})
	);
	const again = await saveAthlete(db, 'merah', null, athlete('BUDI'), noGuardians);
	assert.deepEqual(Object.keys(again.errors ?? {}), ['fullName']);

	const saved = (await getAthlete(db, 'merah', id))?.guardians ?? [];
	assert.deepEqual(saved.map((g) => g.name), ['Ibu', 'Bapak']);
	ok(
		await saveAthlete(db, 'merah', id, athlete('Budi', { status: 'nonaktif' }), {
			save: [guardian('Ibu Baru', saved[0].id)],
			remove: [saved[1].id]
		})
	);
	const after = await getAthlete(db, 'merah', id);
	assert.equal(after?.status, 'nonaktif');
	assert.deepEqual(after?.guardians.map((g) => g.name), ['Ibu Baru']);
});

test('klub lain tidak bisa melihat atau mengubah apa pun', async () => {
	const [mine] = (await listAthletes(db, 'merah')).filter((a) => a.guardian);
	const [guardianRow] = await db.select().from(s.athleteGuardians);
	const [myTeam] = await listTeams(db, 'merah');
	const [myCoach] = await listCoaches(db, 'merah');
	const setup = await getSetup(db, 'biru');
	assert.deepEqual(setup, { coaches: 0, teams: 0, athletes: 0 });

	assert.equal(await getAthlete(db, 'biru', mine.id), undefined);
	assert.equal((await saveCoach(db, 'biru', myCoach.id, coach('X'))).id, null);
	assert.equal((await saveTeam(db, 'biru', myTeam.id, team('X'), none)).id, null);
	assert.equal((await saveAthlete(db, 'biru', mine.id, athlete('X'), noGuardians)).id, null);

	const stolen = await saveAthlete(db, 'biru', null, athlete('X', { teamId: myTeam.id }), noGuardians);
	assert.deepEqual(Object.keys(stolen.errors ?? {}), ['teamId']);
	const before = await teamOf(mine.id);
	ok(await saveTeam(db, 'biru', null, team('Biru'), { added: [mine.id], removed: [] }));
	assert.equal(await teamOf(mine.id), before);
	ok(
		await saveAthlete(db, 'biru', null, athlete('Y'), {
			save: [guardian('Dibajak', guardianRow.id)],
			remove: [guardianRow.id]
		})
	);
	const [still] = await db
		.select()
		.from(s.athleteGuardians)
		.where(eq(s.athleteGuardians.id, guardianRow.id));
	assert.equal(still.name, guardianRow.name);
});

test('level: jenjang ikut tersimpan di kelompok, level anak tidak hilang saat datanya diubah', async () => {
	const levelName = 'Pemula, Mahir';
	const teamId = ok(await saveTeam(db, 'merah', null, { ...team('Berjenjang'), levelName }, none));
	assert.equal((await getTeam(db, 'merah', teamId))?.levelName, levelName);
	const id = ok(await saveAthlete(db, 'merah', null, athlete('Berlevel', { teamId }), noGuardians));
	const level = async () =>
		(await listAthletes(db, 'merah')).find((a) => a.id === id)?.currentLevel;
	assert.equal(await level(), null);
	await db.update(s.athletes).set({ currentLevel: 'Mahir' }).where(eq(s.athletes.id, id));
	ok(await saveAthlete(db, 'merah', id, athlete('Berlevel'), noGuardians));
	assert.equal(await level(), 'Mahir');
});
