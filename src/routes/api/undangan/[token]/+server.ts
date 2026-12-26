import { error, json } from '@sveltejs/kit';
import { getDb } from '#lib/server/db/index.ts';
import {
	acceptAnyInvitation,
	findAnyInvitation,
	invitationProblems
} from '#lib/server/terima-undangan.ts';
import type { RequestHandler } from './$types';

/** Bisa dibuka tanpa akun, karena yang punya tautan memang yang diundang. */
export const GET: RequestHandler = async ({ params, setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store' });
	const invitation = await findAnyInvitation(await getDb(), params.token);
	if (!invitation) error(404, invitationProblems['tidak-berlaku']);
	const { role, name, clubName, childName } = invitation;
	return json({ role, name, clubName, childName });
};

/** Menggabungkan akun yang sedang masuk ke klub yang mengundang. */
export const POST: RequestHandler = async ({ locals, params }) => {
	if (!locals.userId) error(401, 'Silakan masuk terlebih dahulu.');
	const { result, role, clubId, clubName } = await acceptAnyInvitation(
		await getDb(),
		params.token,
		locals.userId
	);
	if (result !== 'diterima') error(result === 'tidak-berlaku' ? 404 : 409, invitationProblems[result]);
	return json({ role, clubId, clubName });
};
