import { error, fail } from '@sveltejs/kit';
import { missingAthletes, readAttendance } from '#lib/attendance.ts';
import { todayInJakarta } from '#lib/format.ts';
import { getAttendanceSheet, saveAttendance } from '#lib/server/absensi.ts';
import { requireCoach } from '#lib/server/guard.ts';
import type { Actions, PageServerLoad } from './$types';

async function findSheet(locals: App.Locals, sessionId: string) {
	const { db, coach } = await requireCoach(locals);
	const sheet = await getAttendanceSheet(db, coach.clubId, sessionId, coach.id);
	if (!sheet) error(404, 'Sesi latihan ini tidak ditemukan.');
	return { db, sheet };
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const { sheet } = await findSheet(locals, params.id);
	return { today: todayInJakarta(), sheet };
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		const { db, sheet } = await findSheet(locals, params.id);
		const ids = sheet.athletes.map((a) => a.id);
		const records = readAttendance(await request.formData(), ids);
		const result = await saveAttendance(db, locals.userId, sheet, records, todayInJakarta());
		if (result === 'belum-harinya') error(400, 'Absensi baru bisa diisi pada hari latihannya.');
		const missing = missingAthletes(records, ids);
		return result === 'tersimpan' ? { records, missing } : fail(400, { records, missing });
	}
};
