import { error, json } from '@sveltejs/kit';
import { clubSchema } from '#lib/account-form.ts';
import { getDb } from '#lib/server/db/index.ts';
import { readBody } from '#lib/server/json-body.ts';
import { createFirstClub, listUserClubs } from '#lib/server/klub.ts';
import type { RequestHandler } from './$types';

const SIGN_IN = 'Silakan masuk terlebih dahulu.';

/** Klub yang masih bisa dibuka pengguna ini, beserta perannya. */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.userId) error(401, SIGN_IN);
	return json(await listUserClubs(await getDb(), locals.userId));
};

/** Hanya untuk akun yang belum terhubung ke klub mana pun, sama seperti di halaman pendaftaran. */
export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.userId) error(401, SIGN_IN);
	const { data, response } = await readBody(clubSchema, request);
	if (!data) return response;
	const db = await getDb();
	const id = await createFirstClub(db, locals.userId, data);
	if (!id) error(409, 'Akun ini sudah terhubung ke klub.');
	return json({ id, ...data }, { status: 201 });
};
