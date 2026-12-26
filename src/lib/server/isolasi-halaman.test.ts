import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { eq } from 'drizzle-orm';
import { todayInJakarta } from '../format.ts';
import { openLocalDatabase } from './db/local.ts';
import * as s from './db/schema.ts';

// Modul $app hanya ada di dalam Vite, jadi diganti supaya load dan action asli bisa dipanggil dari Node.
const stubs: Record<string, string> = {
	'$app/env': 'export const dev = false;',
	'$app/env/private': 'export const DATABASE_URL = undefined;'
};
registerHooks({
	resolve: (specifier, context, next) =>
		specifier in stubs
			? { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true }
			: next(specifier, context)
});

const db = await openLocalDatabase();
(globalThis as { ritmaDb?: unknown }).ritmaDb = Promise.resolve(db);
const today = todayInJakarta();

type Handler = (event: object) => Promise<Record<string, unknown>>;
const root = 'src/routes/(app)';
const pages = await Promise.all(
	globSync('src/routes/[(]app[)]/**/+{page,layout}.server.ts').map(async (file) => {
		const module = await import(pathToFileURL(file).href);
		return {
			name: file.replaceAll('\\', '/').slice(root.length),
			load: module.load as Handler,
			actions: Object.values((module.actions ?? {}) as Record<string, Handler>)
		};
	})
);
const page = (name: string) => {
	const found = pages.find((p) => p.name === name);
	assert.ok(found, name);
	return found;
};

const event = (
	userId: string | null,
	{ id = 'merah-sesi', search = '', form = {} as Record<string, string> } = {}
) => ({
	locals: { userId },
	params: { id },
	url: new URL(`http://localhost/${search}`),
	request: new Request('http://localhost/', { method: 'POST', body: new URLSearchParams(form) })
});

before(async () => {
	for (const club of ['merah', 'biru']) {
		const key = (name: string) => `${club}-${name}`;
		await db.insert(s.clubs).values({ id: club, name: club, sportType: 'futsal', city: 'X' });
		await db.insert(s.users).values([
			{ id: key('admin'), name: 'A', email: `${club}@example.com` },
			{ id: key('pelatih'), name: 'P', email: `pelatih-${club}@example.com` }
		]);
		await db.insert(s.clubMembers).values([
			{ clubId: club, userId: key('admin'), role: 'admin' },
			{ clubId: club, userId: key('pelatih'), role: 'coach' }
		]);
		await db.insert(s.coaches).values({ id: key('coach'), clubId: club, name: key('coach') });
		await db.insert(s.teams).values({ id: key('tim'), clubId: club, name: key('tim') });
		await db.insert(s.athletes).values({
			id: key('anak'),
			clubId: club,
			teamId: key('tim'),
			fullName: key('anak'),
			birthDate: '2015-01-01',
			gender: 'L',
			joinedAt: today
		});
		await db.insert(s.trainingSessions).values({
			id: key('sesi'),
			clubId: club,
			teamId: key('tim'),
			title: key('sesi'),
			date: today,
			startTime: '07:00',
			endTime: '08:00'
		});
	}
});

test('semua halaman pengurus ditemukan', () => assert.ok(pages.length >= 8, String(pages.length)));

for (const { name, load, actions } of pages) {
	test(`${name}: menolak tamu dan pelatih`, async () => {
		for (const handler of [load, ...actions]) {
			await assert.rejects(async () => handler(event(null)), { status: 401 });
			await assert.rejects(async () => handler(event('merah-pelatih')), { status: 403 });
		}
	});
}

test('profil klub: hanya klub sendiri', async () => {
	const { load } = page('/(anggota)/klub/+page.server.ts');
	const { profile } = await load(event('merah-admin'));
	assert.equal((profile as { name: string }).name, 'merah');
});

test('ubah profil klub: isian salah ditolak, yang tersimpan hanya klub sendiri', async () => {
	const { load, actions } = page('/(anggota)/klub/ubah/+page.server.ts');
	const form = { name: 'merah', sportType: 'voli', city: 'Y', address: ' Lapangan 1 ', id: 'biru' };
	const rejected = await actions[0](event('merah-admin', { form: { ...form, city: ' ' } }));
	assert.equal(rejected.status, 400);
	await assert.rejects(actions[0](event('merah-admin', { form })), {
		status: 303,
		location: '/klub?tersimpan=1'
	});
	const read = async (user: string) => (await load(event(user))).values;
	assert.deepEqual(await read('merah-admin'), {
		name: 'merah',
		sportType: 'voli',
		city: 'Y',
		address: 'Lapangan 1',
		description: ''
	});
	assert.equal(((await read('biru-admin')) as { sportType: string }).sportType, 'futsal');
});

test('jadwal: hanya sesi dan kelompok klub sendiri, saringan klub lain diabaikan', async () => {
	const { load } = page('/jadwal/+page.server.ts');
	const data = await load(event('merah-admin', { search: '?kelompok=biru-tim' }));
	const text = JSON.stringify([data.teams, await data.sessions]);
	assert.match(text, /merah-sesi/);
	assert.doesNotMatch(text, /biru/);
	assert.equal((data.query as { teamId: unknown }).teamId, null);
});

test('buat jadwal: pilihan dan isian hanya dari klub sendiri', async () => {
	const { load, actions } = page('/jadwal/buat/+page.server.ts');
	const options = JSON.stringify(await load(event('merah-admin', { search: '?kelompok=biru-tim' })));
	assert.match(options, /merah-tim.*merah-coach/);
	assert.doesNotMatch(options, /biru/);

	const form = {
		teamId: 'biru-tim',
		coachId: 'biru-coach',
		title: 'X',
		date: today,
		startTime: '09:00',
		endTime: '10:00'
	};
	const result = (await actions[0](event('merah-admin', { form }))) as {
		status: number;
		data: { errors: object };
	};
	assert.equal(result.status, 400);
	assert.deepEqual(Object.keys(result.data.errors), ['teamId', 'coachId']);
	assert.equal(await db.$count(s.trainingSessions), 2);
});

test('absensi: sesi klub lain tidak bisa dibuka maupun diisi', async () => {
	const { load, actions } = page('/jadwal/[id]/absensi/+page.server.ts');
	const foreign = { id: 'biru-sesi', form: { 'status-biru-anak': 'alpa' } };
	await assert.rejects(load(event('merah-admin', foreign)), { status: 404 });
	await assert.rejects(actions[0](event('merah-admin', foreign)), { status: 404 });

	// Id anak klub lain yang diselipkan ke sesi sendiri diabaikan.
	const form = { 'status-merah-anak': 'hadir', 'status-biru-anak': 'alpa' };
	await actions[0](event('merah-admin', { form }));
	const rows = await db.select({ id: s.attendances.athleteId }).from(s.attendances);
	assert.deepEqual(rows, [{ id: 'merah-anak' }]);
	assert.equal(
		await db.$count(s.attendances, eq(s.attendances.sessionId, 'biru-sesi')),
		0
	);
});

test('pelatih: hanya sesi yang dipimpin atau kelompok binaannya', async () => {
	const load = async (name: string) =>
		(await import(pathToFileURL(`src/routes/(pelatih)/${name}+page.server.ts`).href)) as {
			load: Handler;
			actions: Record<string, Handler>;
		};
	const list = await load('latihan/');
	const sheet = await load('latihan/[id]/absensi/');
	const save = sheet.actions.default;
	const reports = await load('latihan/rapor/');
	const report = await load('latihan/rapor/[id]/');
	const saveReport = report.actions.default;
	const history = await load('latihan/rapor/[id]/riwayat/');
	const loads = [list, sheet, reports, report, history].map((p) => p.load);
	for (const handler of [...loads, save, saveReport]) {
		await assert.rejects(async () => handler(event(null)), { status: 401 });
		await assert.rejects(async () => handler(event('merah-pelatih')), { status: 403 });
		await assert.rejects(async () => handler(event('merah-admin')), { status: 403 });
	}

	const coachId = 'merah-coach';
	await db.update(s.coaches).set({ userId: 'merah-pelatih' }).where(eq(s.coaches.id, coachId));
	const session = { clubId: 'merah', date: today, startTime: '09:00', endTime: '10:00' };
	await db.insert(s.teams).values({ id: 'merah-lain', clubId: 'merah', name: 'lain' });
	await db.insert(s.trainingSessions).values([
		{ ...session, id: 'dipimpin', teamId: 'merah-lain', title: 'X', coachId },
		{ ...session, id: 'bukan-saya', teamId: 'merah-lain', title: 'X' }
	]);
	const seen = async () =>
		((await list.load(event('merah-pelatih'))).todaySessions as { id: string }[]).map((x) => x.id);
	assert.deepEqual(await seen(), ['dipimpin']);
	await db.update(s.teams).set({ coachId }).where(eq(s.teams.id, 'merah-tim'));
	assert.deepEqual(await seen(), ['merah-sesi', 'dipimpin']);

	const other = { clubId: 'merah', birthDate: '2015-01-01', gender: 'L' as const, joinedAt: today };
	const outsider = { ...other, id: 'anak-lain', teamId: 'merah-lain', fullName: 'anak-lain' };
	await db.insert(s.athletes).values(outsider);
	const overview = await reports.load(event('merah-pelatih', { search: '?kelompok=merah-lain' }));
	assert.deepEqual((overview.teams as { id: string }[]).map((t) => t.id), ['merah-tim']);
	assert.deepEqual(((await overview.rows) as { name: string }[]).map((r) => r.name), ['merah-anak']);

	for (const id of ['anak-lain', 'biru-anak']) {
		await assert.rejects(report.load(event('merah-pelatih', { id })), { status: 404 });
		await assert.rejects(saveReport(event('merah-pelatih', { id })), { status: 404 });
		await assert.rejects(history.load(event('merah-pelatih', { id })), { status: 404 });
	}
	assert.ok(await history.load(event('merah-pelatih', { id: 'merah-anak' })));
	const partial = await saveReport(
		event('merah-pelatih', { id: 'merah-anak', form: { 'skor-teknik': '4' } })
	);
	assert.equal(partial.status, 400);
	const level = async () => {
		const { athletes } = await page('/(anggota)/anak/+page.server.ts').load(event('merah-admin'));
		const rows = athletes as { id: string; currentLevel: string | null }[];
		return rows.find((a) => a.id === 'merah-anak')?.currentLevel;
	};
	assert.equal(await level(), null);
	const scores = { 'skor-teknik': '4', 'skor-kebugaran': '3', 'skor-kerja-sama': '5', 'skor-disiplin': '4' };
	// Bulan di formulir menang atas alamat, seperti formulir yang dibuka sebelum pergantian bulan.
	const filled = { ...scores, level: 'Level 2', bulan: today.slice(0, 7) };
	await assert.rejects(
		saveReport(event('merah-pelatih', { id: 'merah-anak', search: '?bulan=x', form: filled })),
		{ status: 303, location: '/latihan/rapor?tersimpan=1' }
	);
	assert.equal(await level(), 'Level 2');
	const [stored] = await db.select().from(s.assessments);
	assert.deepEqual([stored.coachId, stored.periodMonth], [coachId, Number(today.slice(5, 7))]);

	for (const id of ['bukan-saya', 'biru-sesi']) {
		await assert.rejects(sheet.load(event('merah-pelatih', { id })), { status: 404 });
		await assert.rejects(save(event('merah-pelatih', { id })), { status: 404 });
	}
	const form = { 'status-merah-anak': 'sakit' };
	await save(event('merah-pelatih', { form }));
	const [row] = await db.select().from(s.attendances);
	assert.deepEqual([row.status, row.recordedBy], ['sakit', 'merah-pelatih']);

	// Halaman pengurus mengarahkan pelatih ke halamannya sendiri, tanpa menjalankan aksinya.
	for (const { load, actions } of pages) {
		for (const handler of [load, ...actions]) {
			await assert.rejects(async () => handler(event('merah-pelatih')), {
				status: 303,
				location: '/latihan'
			});
		}
	}
});

test('orang tua: hanya anak yang tertaut ke akunnya, hanya baca', async () => {
	const load = async (name: string) =>
		(await import(pathToFileURL(`src/routes/(ortu)/ortu/${name}+page.server.ts`).href)) as {
			load: Handler;
			actions?: object;
		};
	const home = await load('');
	const report = await load('[id]/rapor/');
	const schedule = await load('[id]/jadwal/');
	const bills = await load('[id]/tagihan/');
	const root = await load('[id]/');
	const childPages = [report, schedule, bills, root];
	for (const page of childPages) assert.equal(page.actions, undefined);
	const parent = 'merah-ortu';
	const own = event(parent, { id: 'merah-anak' });
	await db.insert(s.users).values({ id: parent, name: 'O', email: 'ortu@example.com' });
	for (const handler of [home, ...childPages].map((p) => p.load)) {
		await assert.rejects(async () => handler(event(null)), { status: 401 });
		await assert.rejects(async () => handler(event('merah-admin')), { status: 403 });
		await assert.rejects(async () => handler(own), { status: 403 });
	}

	const guardian = { userId: parent, name: 'O', relation: 'ibu' as const };
	await db.insert(s.athleteGuardians).values([
		{ ...guardian, athleteId: 'merah-anak' },
		{ ...guardian, athleteId: 'merah-anak' },
		// Tertaut di klub yang tidak pernah memberi akses, jadi tidak boleh terlihat.
		{ ...guardian, athleteId: 'biru-anak' }
	]);
	await db.insert(s.clubMembers).values({ clubId: 'merah', userId: parent, role: 'parent' });
	const { children } = await home.load(own);
	assert.deepEqual((children as { id: string }[]).map((c) => c.id), ['merah-anak']);
	assert.equal(((await report.load(own)).athlete as { id: string }).id, 'merah-anak');
	for (const id of ['anak-lain', 'biru-anak']) {
		for (const page of childPages) {
			await assert.rejects(page.load(event(parent, { id })), { status: 404 });
		}
	}
	assert.ok(await schedule.load(own));
	assert.ok(await bills.load(own));

	const apis = globSync('src/routes/api/anak/[[]athleteId[]]/*/+server.ts');
	assert.equal(apis.length, 4);
	const call = (GET: Handler, userId: string | null, athleteId = 'merah-anak') =>
		GET({ locals: { userId }, params: { athleteId }, url: new URL('http://localhost/') });
	for (const file of apis) {
		const { GET } = (await import(pathToFileURL(file).href)) as { GET: Handler };
		assert.match(await (await (call(GET, parent) as unknown as Promise<Response>)).text(), /merah-/);
		await assert.rejects(call(GET, null), { status: 401 }, file);
		await assert.rejects(call(GET, 'biru-admin'), { status: 403 }, file);
		for (const id of ['anak-lain', 'biru-anak', 'tidak-ada']) {
			await assert.rejects(call(GET, parent, id), { status: 404 }, file);
		}
	}
	const read = async (name: string) => {
		const file = `src/routes/api/anak/[athleteId]/${name}/+server.ts`;
		const { GET } = (await import(pathToFileURL(file).href)) as { GET: Handler };
		return ((await call(GET, parent)) as unknown as Response).json();
	};
	const summary = await read('ringkasan');
	assert.deepEqual(
		[summary.id, summary.level, summary.latestReport.level, summary.attendance, summary.openInvoices],
		['merah-anak', 'Level 2', 'Level 2', { total: 1, present: 0 }, null]
	);
	assert.ok('nextSession' in summary);
	const attendance = await read('kehadiran');
	assert.deepEqual(attendance.summary, { total: 1, hadir: 0, izin: 0, sakit: 1, alpa: 0 });
	assert.deepEqual(
		attendance.sessions.map((x: { id: string; status: string }) => [x.id, x.status]),
		[['merah-sesi', 'sakit']]
	);

	const old = { clubId: 'merah', periodYear: 2020, periodMonth: 3, level: 'Level 1' };
	await db.insert(s.assessments).values([
		{ ...old, id: 'lama', athleteId: 'merah-anak' },
		{ ...old, id: 'asing', athleteId: 'anak-lain' }
	]);
	await db.insert(s.assessmentItems).values(
		['lama', 'asing'].map((assessmentId) => ({ assessmentId, aspect: 'teknik', score: 2 }))
	);
	const { athlete, reports } = await read('rapor');
	assert.equal(athlete.id, 'merah-anak');
	assert.deepEqual(
		reports.map((r: { period: string; average: number }) => [r.period, r.average]),
		[
			[today.slice(0, 7), 4],
			['2020-03', 2]
		]
	);

	const invoice = { periodYear: 2026, amount: 100, dueDate: '2026-12-10', note: 'catatan dalam' };
	await db.insert(s.invoices).values([
		{ ...invoice, id: 'cicil', clubId: 'merah', athleteId: 'merah-anak', periodMonth: 12, paidAmount: 40, status: 'sebagian' },
		{ ...invoice, id: 'penuh', clubId: 'merah', athleteId: 'merah-anak', periodMonth: 11 },
		{ ...invoice, id: 'asing', clubId: 'merah', athleteId: 'anak-lain', periodMonth: 12 }
	]);
	await db.insert(s.payments).values({
		invoiceId: 'cicil',
		amount: 40,
		paidAt: '2026-12-05',
		method: 'tunai',
		note: 'catatan dalam'
	});
	const billing = await read('tagihan');
	type Row = { id: string; remaining: number; payments: { amount: number }[] };
	assert.deepEqual(
		billing.invoices.map((i: Row) => [i.id, i.remaining, i.payments.map((p) => p.amount)]),
		[
			['cicil', 60, [40]],
			['penuh', 100, []]
		]
	);
	assert.equal(billing.remaining, 160);
	assert.doesNotMatch(JSON.stringify(billing), /catatan dalam/);
	await assert.rejects(root.load(own), { status: 303, location: '/ortu/merah-anak/jadwal' });
	for (const { load, actions } of pages) {
		for (const handler of [load, ...actions]) {
			await assert.rejects(async () => handler(own), { status: 303, location: '/ortu' });
		}
	}

	await db.update(s.clubMembers).set({ status: 'nonaktif' }).where(eq(s.clubMembers.userId, parent));
	for (const page of childPages) await assert.rejects(page.load(own), { status: 403 });
});

test('detail rapor: pengurus klub, pelatih pembina, dan orang tua anak itu saja', async () => {
	const file = 'src/routes/api/anak/[athleteId]/rapor/[period]/+server.ts';
	const { GET } = (await import(pathToFileURL(file).href)) as {
		GET: (event: object) => Promise<Response>;
	};
	const read = (userId: string | null, athleteId = 'detail-anak', period = '2026-11') =>
		GET({ locals: { userId }, params: { athleteId, period } });
	const users = ['pembina', 'pelatih-lain', 'wali', 'wali-lain'].map((name) => `detail-${name}`);
	await db.insert(s.users).values(users.map((id) => ({ id, name: id, email: `${id}@example.com` })));
	const [coach, otherCoach, parent, otherParent] = users;
	await db.insert(s.clubMembers).values([
		{ clubId: 'merah', userId: coach, role: 'coach' },
		{ clubId: 'merah', userId: otherCoach, role: 'coach' },
		{ clubId: 'merah', userId: parent, role: 'parent' },
		{ clubId: 'merah', userId: otherParent, role: 'parent' }
	]);
	await db.insert(s.coaches).values(
		[coach, otherCoach].map((userId) => ({ id: userId, clubId: 'merah', userId, name: userId }))
	);
	await db.insert(s.teams).values({ id: 'detail-tim', clubId: 'merah', name: 'D', coachId: coach });
	const child = { clubId: 'merah', birthDate: '2015-01-01', gender: 'P' as const, joinedAt: today };
	await db.insert(s.athletes).values([
		{ ...child, id: 'detail-anak', teamId: 'detail-tim', fullName: 'Anak D' },
		{ ...child, id: 'detail-anak-lain', fullName: 'Anak E' }
	]);
	const guardian = { name: 'W', relation: 'wali' as const };
	await db.insert(s.athleteGuardians).values([
		{ ...guardian, userId: parent, athleteId: 'detail-anak' },
		{ ...guardian, userId: otherParent, athleteId: 'detail-anak-lain' }
	]);
	const report = { clubId: 'merah', athleteId: 'detail-anak', periodYear: 2026, periodMonth: 11 };
	const [{ id: assessmentId }] = await db
		.insert(s.assessments)
		.values({ ...report, coachId: coach, level: 'Level 2' })
		.returning();
	await db.insert(s.assessmentItems).values({ assessmentId, aspect: 'teknik', score: 4 });

	for (const userId of ['merah-admin', coach, parent]) {
		const body = await (await read(userId)).json();
		assert.deepEqual([body.name, body.coachName, body.scores], ['Anak D', coach, { teknik: 4 }]);
	}
	await assert.rejects(read(null), { status: 401 });
	for (const userId of [otherCoach, otherParent, 'biru-admin', 'tidak-ada']) {
		await assert.rejects(read(userId), { status: 404 }, userId);
	}
	for (const period of ['2026-10', '2026-13', 'x']) {
		await assert.rejects(read('merah-admin', 'detail-anak', period), { status: 404 }, period);
	}

	// Akses berhenti begitu pembina diganti, anak nonaktif, atau keanggotaan orang tua dicabut.
	const team = eq(s.teams.id, 'detail-tim');
	await db.update(s.teams).set({ coachId: otherCoach }).where(team);
	await assert.rejects(read(coach), { status: 404 });
	assert.ok(await read(otherCoach));
	await db.update(s.athletes).set({ status: 'nonaktif' }).where(eq(s.athletes.id, 'detail-anak'));
	await assert.rejects(read(otherCoach), { status: 404 });
	assert.ok(await read(parent));
	await db.update(s.clubMembers).set({ status: 'nonaktif' }).where(eq(s.clubMembers.userId, parent));
	await assert.rejects(read(parent), { status: 404 });
});

test('riwayat absensi: hanya sesi dan anak klub sendiri', async () => {
	const { load } = page('/riwayat/absensi/+page.server.ts');
	const data = await load(event('merah-admin', { search: '?kelompok=biru-tim&anak=biru-anak' }));
	const text = JSON.stringify([data.options, data.query, await data.rows]);
	assert.match(text, /merah-tim/);
	assert.doesNotMatch(text, /biru/);
	for (const [name, id] of [
		['/riwayat/absensi/[id]/+page.server.ts', 'biru-sesi'],
		['/riwayat/absensi/anak/[id]/+page.server.ts', 'biru-anak']
	]) {
		await assert.rejects(page(name).load(event('merah-admin', { id })), { status: 404 });
	}
});

test('riwayat tagihan dan rapor: data klub lain tidak ikut dan tidak bisa dibuka', async () => {
	for (const club of ['merah', 'biru']) {
		const athlete = { clubId: club, athleteId: `${club}-anak`, periodYear: 2020, periodMonth: 5 };
		await db.insert(s.invoices).values({ ...athlete, amount: 50_000, dueDate: '2020-05-10' });
		await db.insert(s.assessments).values({ ...athlete, id: `${club}-arsip`, level: 'Dasar' });
		await db
			.insert(s.assessmentItems)
			.values({ assessmentId: `${club}-arsip`, aspect: 'teknik', score: 3 });
	}
	for (const name of ['tagihan', 'rapor']) {
		const { load } = page(`/riwayat/${name}/+page.server.ts`);
		const data = await load(event('merah-admin', { search: '?tahun=2020&kelompok=biru-tim&anak=biru-anak' }));
		const text = JSON.stringify([data.options, data.query, await data.rows]);
		assert.match(text, /merah-anak/);
		assert.doesNotMatch(text, /biru/);
	}
	const { load } = page('/riwayat/rapor/[id]/[period]/+page.server.ts');
	const open = (id: string) =>
		load({ ...event('merah-admin'), params: { id, period: '2020-05' } });
	assert.equal(((await open('merah-anak')).report as { name: string }).name, 'merah-anak');
	await assert.rejects(open('biru-anak'), { status: 404 });
});
