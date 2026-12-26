import { error, json } from '@sveltejs/kit';
import { adminSchema } from '#lib/member-form.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { check, invalid, readJsonObject } from '#lib/server/json-body.ts';
import { getClubAccess, inviteAdmin } from '#lib/server/undangan-pengurus.ts';
import { inviteGuardian } from '#lib/server/undangan-wali.ts';
import { INVITATION_DAYS, inviteCoach } from '#lib/server/undangan.ts';
import type { RequestHandler } from './$types';

/** Undangan yang belum diterima dan belum kedaluwarsa. */
export const GET: RequestHandler = async ({ locals, params }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const { invitations, coaches, guardians } = await getClubAccess(db, params.clubId);
	return json([
		...invitations.map((i) => ({ role: 'admin', ...i })),
		...coaches
			.filter((c) => c.invitedUntil && !c.email)
			.map((c) => ({ role: 'coach', coachId: c.id, name: c.name, expiresAt: c.invitedUntil })),
		...guardians
			.filter((g) => g.invitedUntil && !g.email)
			.map((g) => ({
				role: 'parent',
				athleteId: g.athleteId,
				guardianId: g.id,
				name: g.name,
				expiresAt: g.invitedUntil
			}))
	]);
};

/**
 * `role` admin dengan `name`, coach dengan `coachId`, atau parent dengan `athleteId` dan `guardianId`.
 * Tautannya hanya dikirim sekali.
 */
export const POST: RequestHandler = async ({ locals, params, request, url }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const body = await readJsonObject(request);
	const text = (name: string) => (typeof body[name] === 'string' ? body[name] : '');
	let token: string | null;
	if (body.role === 'admin') {
		const { data, response } = check(adminSchema, body);
		if (!data) return response;
		token = await inviteAdmin(db, params.clubId, data, locals.userId);
	} else if (body.role === 'coach') {
		token = await inviteCoach(db, params.clubId, text('coachId'), locals.userId);
	} else if (body.role === 'parent') {
		const [athleteId, guardianId] = [text('athleteId'), text('guardianId')];
		token = await inviteGuardian(db, params.clubId, athleteId, guardianId, locals.userId);
	} else return invalid({ role: 'Pilih admin, coach, atau parent.' });
	if (!token) error(404, 'Orang ini tidak ditemukan, nonaktif, atau sudah punya akun.');
	const link = `${url.origin}/undangan/${token}`;
	return json({ link, validDays: INVITATION_DAYS }, { status: 201 });
};
