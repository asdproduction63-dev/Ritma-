import { error, redirect } from '@sveltejs/kit';
import {
	findAdminClub,
	findChildren,
	findCoach,
	findReportClub,
	hasMembership,
	isClubAdmin
} from './access.ts';
import { getDb } from './db/index.ts';

const NO_ACCESS = 'Akun ini tidak punya akses aktif di klub mana pun. Hubungi pengurus klub Anda.';

/** Menolak permintaan kecuali penggunanya pengurus aktif klub ini, lalu mengembalikan koneksi database. */
export async function requireClubAdmin(locals: App.Locals, clubId: string) {
	if (!locals.userId) error(401, 'Silakan masuk terlebih dahulu.');
	const db = await getDb();
	// 404, bukan 403, supaya orang luar tidak bisa menebak klub mana yang ada.
	if (!(await isClubAdmin(db, locals.userId, clubId))) error(404, 'Klub tidak ditemukan.');
	return db;
}

/** Dipakai setiap halaman pengurus. Load layout tidak selalu berjalan ulang, jadi tidak cukup dijaga di sana. */
export async function requireAdminClub(locals: App.Locals) {
	if (!locals.userId) error(401, 'Silakan masuk terlebih dahulu.');
	const db = await getDb();
	const club = await findAdminClub(db, locals.userId);
	if (!club) {
		if (await findCoach(db, locals.userId)) redirect(303, '/latihan');
		if ((await findChildren(db, locals.userId)).length > 0) redirect(303, '/ortu');
		// Akun baru melanjutkan pendaftaran.
		if (!(await hasMembership(db, locals.userId))) redirect(303, '/klub-baru');
		error(403, NO_ACCESS);
	}
	return { db, club };
}

export async function requireCoach(locals: App.Locals) {
	if (!locals.userId) error(401, 'Silakan masuk terlebih dahulu.');
	const db = await getDb();
	const coach = await findCoach(db, locals.userId);
	if (!coach) error(403, NO_ACCESS);
	return { db, coach };
}

export async function requireParent(locals: App.Locals) {
	if (!locals.userId) error(401, 'Silakan masuk terlebih dahulu.');
	const db = await getDb();
	const children = await findChildren(db, locals.userId);
	if (children.length === 0) error(403, NO_ACCESS);
	return { db, children };
}

/** Anak milik orang tua ini. Anak lain dijawab seolah tidak ada. */
export async function requireChild(locals: App.Locals, athleteId: string) {
	const { db, children } = await requireParent(locals);
	const child = children.find((c) => c.id === athleteId);
	if (!child) error(404, 'Data anak tidak ditemukan.');
	return { db, child };
}

/** 404 untuk yang tidak berhak, supaya orang luar tidak bisa menebak anak mana yang ada. */
export async function requireReportReader(locals: App.Locals, athleteId: string) {
	if (!locals.userId) error(401, 'Silakan masuk terlebih dahulu.');
	const db = await getDb();
	const clubId = await findReportClub(db, locals.userId, athleteId);
	if (!clubId) error(404, 'Rapor ini tidak ditemukan.');
	return { db, clubId };
}
