import { error, redirect } from '@sveltejs/kit';
import { findAdminClub, findCoach, hasMembership, isClubAdmin } from './access.ts';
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
