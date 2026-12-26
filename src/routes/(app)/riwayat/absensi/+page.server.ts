import { getAttendanceYears, listArchivedSessions } from '#lib/server/arsip.ts';
import { loadArchive } from '#lib/server/arsip-halaman.ts';
import { requireAdminClub } from '#lib/server/guard.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, club } = await requireAdminClub(locals);
	return loadArchive(db, club.id, url, getAttendanceYears, listArchivedSessions);
};
