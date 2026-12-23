import { error, json } from '@sveltejs/kit';
import { attendanceFromJson, missingAthletes } from '#lib/attendance.ts';
import { todayInJakarta } from '#lib/format.ts';
import { getAttendanceSheet, saveAttendance } from '#lib/server/absensi.ts';
import type { Database } from '#lib/server/db/types.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import type { RequestHandler } from './$types';

async function findSheet(db: Database, clubId: string, sessionId: string) {
	const sheet = await getAttendanceSheet(db, clubId, sessionId);
	if (!sheet) error(404, 'Sesi latihan ini tidak ditemukan.');
	return sheet;
}

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	return json(await findSheet(db, params.clubId, params.sessionId));
};

/** Menerima `{ "records": { "<id anak>": "hadir" | "izin" | "sakit" | "alpa" } }` untuk semua anak. */
export const PUT: RequestHandler = async ({ locals, params, request }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const sheet = await findSheet(db, params.clubId, params.sessionId);
	const body: unknown = await request.json().catch(() => error(400, 'Isi permintaan harus JSON.'));
	const ids = sheet.athletes.map((a) => a.id);
	const records = attendanceFromJson(body, ids);
	const result = await saveAttendance(db, locals.userId, sheet, records, todayInJakarta());
	if (result === 'belum-harinya') error(400, 'Absensi baru bisa diisi pada hari latihannya.');
	if (result === 'belum-lengkap') {
		return json(
			{ message: 'Masih ada anak yang belum diisi.', missing: missingAthletes(records, ids) },
			{ status: 400 }
		);
	}
	return json(await findSheet(db, params.clubId, params.sessionId));
};
