import { error, json } from '@sveltejs/kit';
import { attendanceSummary } from '#lib/attendance.ts';
import { getAttendanceSheet } from '#lib/server/absensi.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const sheet = await getAttendanceSheet(db, params.clubId, params.sessionId);
	if (!sheet) error(404, 'Sesi latihan ini tidak ditemukan.');
	return json({ sessionId: sheet.session.id, ...attendanceSummary(sheet) });
};
