import { error, json } from '@sveltejs/kit';
import { addDays, daysBetween, isIsoDate, todayInJakarta, weekStart } from '#lib/format.ts';
import { requireClubAdmin } from '#lib/server/guard.ts';
import { createSession, getSession, listSessions } from '#lib/server/jadwal.ts';
import { sessionValuesFromJson } from '#lib/session-form.ts';
import type { RequestHandler } from './$types';

const MAX_DAYS = 92;

/** `?dari=YYYY-MM-DD&sampai=YYYY-MM-DD&kelompok=id`. Tanpa tanggal berarti minggu ini. */
export const GET: RequestHandler = async ({ locals, params, url }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const from = url.searchParams.get('dari') ?? weekStart(todayInJakarta());
	if (!isIsoDate(from)) error(400, 'Tanggal "dari" harus berformat YYYY-MM-DD.');
	const to = url.searchParams.get('sampai') ?? addDays(from, 6);
	if (!isIsoDate(to)) error(400, 'Tanggal "sampai" harus berformat YYYY-MM-DD.');
	const days = daysBetween(from, to) + 1;
	if (days < 1 || days > MAX_DAYS) error(400, `Rentang tanggal harus 1 sampai ${MAX_DAYS} hari.`);
	const teamId = url.searchParams.get('kelompok');
	return json(await listSessions(db, params.clubId, { from, to, teamId }));
};

/** Isian salah dijawab 400 dengan `errors` per kolom, sama seperti di formulir. */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	const db = await requireClubAdmin(locals, params.clubId);
	const body: unknown = await request.json().catch(() => error(400, 'Isi permintaan harus JSON.'));
	const { id, errors } = await createSession(
		db,
		params.clubId,
		locals.userId,
		sessionValuesFromJson(body)
	);
	if (!id) return json({ message: 'Ada isian yang perlu diperbaiki.', errors }, { status: 400 });
	return json(await getSession(db, params.clubId, id), { status: 201 });
};
