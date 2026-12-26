import { error, json } from '@sveltejs/kit';
import type { z } from 'zod';
import { readValues, type Errors } from '../account-form.ts';
import { readGuardians } from '../member-form.ts';

export async function readJsonObject(request: Request) {
	const body: unknown = await request.json().catch(() => error(400, 'Isi permintaan harus JSON.'));
	if (typeof body !== 'object' || body === null || Array.isArray(body)) {
		error(400, 'Isi permintaan harus objek JSON.');
	}
	return body as Record<string, unknown>;
}

export const invalid = (errors: object) =>
	json({ message: 'Ada isian yang perlu diperbaiki.', errors }, { status: 400 });

/** Memeriksa isi permintaan dengan skema formulir. Yang salah dijawab 400 dengan `errors` per kolom. */
export async function readBody<S extends z.ZodObject>(
	schema: S,
	request: Request
): Promise<Read<S>> {
	return check(schema, await readJsonObject(request));
}

/** Seperti `readBody`, tetapi status wajib dikirim supaya data nonaktif tidak aktif lagi tanpa sengaja. */
export async function readUpdate<S extends z.ZodObject>(
	schema: S,
	request: Request
): Promise<Read<S>> {
	const body = await readJsonObject(request);
	return check(schema, { ...body, status: typeof body.status === 'string' && body.status ? body.status : 'kosong' });
}

type Read<S extends z.ZodObject> =
	| { data: z.output<S>; body: Record<string, unknown>; response: null }
	| { data: null; body: null; response: Response };

export function check<S extends z.ZodObject>(schema: S, body: Record<string, unknown>): Read<S> {
	const { data, errors } = readValues(schema, (name) => body[name]);
	return data
		? { data, body, response: null }
		: { data: null, body: null, response: invalid(errors as Errors) };
}

/** Daftar wali lengkap. Yang ada di `currentIds` tetapi tidak dikirim berarti dihapus. */
export function guardiansFrom(list: unknown, currentIds: string[]) {
	if (!Array.isArray(list)) error(400, 'Isian guardians harus berupa daftar.');
	if (list.length > 50) error(400, 'Daftar guardians terlalu panjang.');
	const form = new FormData();
	const ids = new Set<string>();
	for (const item of list) {
		const row = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
		const text = (name: string) => (typeof row[name] === 'string' ? row[name] : '');
		const id = text('id');
		if (id && (!currentIds.includes(id) || ids.has(id))) error(400, 'Id wali tidak dikenal.');
		if (id) ids.add(id);
		for (const name of ['id', 'name', 'relation', 'phone', 'email']) {
			form.append(`wali-${name}`, text(name));
		}
	}
	const { save, remove, errors } = readGuardians(form);
	return { save, remove: [...remove, ...currentIds.filter((id) => !ids.has(id))], errors };
}
