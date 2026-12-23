import { error } from '@sveltejs/kit';
import { isClubAdmin } from './access.ts';
import { getDb } from './db/index.ts';

/** Menolak permintaan kecuali penggunanya pengurus aktif klub ini, lalu mengembalikan koneksi database. */
export async function requireClubAdmin(locals: App.Locals, clubId: string) {
	if (!locals.userId) error(401, 'Silakan masuk terlebih dahulu.');
	const db = await getDb();
	// 404, bukan 403, supaya orang luar tidak bisa menebak klub mana yang ada.
	if (!(await isClubAdmin(db, locals.userId, clubId))) error(404, 'Klub tidak ditemukan.');
	return db;
}
