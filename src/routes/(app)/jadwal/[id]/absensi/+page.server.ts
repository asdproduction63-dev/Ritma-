import { error, fail } from '@sveltejs/kit';
import { missingAthletes, readAttendance } from '#lib/attendance.ts';
import { todayInJakarta } from '#lib/format.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import { mockAttendanceSheet, mockSaveAttendance } from '#lib/server/schedule-mock.ts';
import type { Actions, PageServerLoad } from './$types';

function findSheet(id: string, today: string) {
	const sheet = mockAttendanceSheet(id, today);
	if (!sheet) error(404, 'Sesi latihan ini tidak ditemukan.');
	return sheet;
}

export const load: PageServerLoad = async ({ locals, params }) => {
	await requireAdminClub(locals);
	const today = todayInJakarta();
	return { today, sheet: findSheet(params.id, today) };
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		await requireAdminClub(locals);
		const today = todayInJakarta();
		const { session, athletes } = findSheet(params.id, today);
		if (session.date > today) error(400, 'Absensi baru bisa diisi pada hari latihannya.');

		const ids = athletes.map((a) => a.id);
		const records = readAttendance(await request.formData(), ids);
		const missing = missingAthletes(records, ids);
		if (missing.length > 0) return fail(400, { records, missing });

		mockSaveAttendance(params.id, records);
		return { records, missing: [] };
	}
};
