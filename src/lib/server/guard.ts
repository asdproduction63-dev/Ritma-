import { error } from '@sveltejs/kit';
import { findAdminClub, isClubAdmin } from './access.ts';
import { getDb } from './db/index.ts';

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
	if (!club) error(404, 'Akun ini belum terhubung ke klub mana pun.');
	return { db, club };
}
