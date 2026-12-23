import type { RequestEvent } from '@sveltejs/kit';
import { parseSetCookieHeader } from 'better-auth/cookies';
import { dev } from '$app/env';
import { BETTER_AUTH_SECRET } from '$app/env/private';
import { createAuth, IP_HEADER, type Auth } from './auth.ts';
import { getDb } from './db/index.ts';

let auth: Promise<Auth> | undefined;

/** Satu untuk seluruh server, karena pembatas percobaan masuk disimpan di dalamnya. */
function getAuth(origin: string) {
	const secret = BETTER_AUTH_SECRET ?? (dev ? 'rahasia-khusus-pengembangan-lokal' : undefined);
	if (!secret) throw new Error('BETTER_AUTH_SECRET belum diisi.');
	auth ??= getDb().then((db) => createAuth(db, { origin, secret }));
	return auth.catch((error) => {
		auth = undefined;
		throw error;
	});
}

function copyCookies(headers: Headers, { cookies }: RequestEvent) {
	for (const line of headers.getSetCookie()) {
		for (const [name, c] of parseSetCookieHeader(line)) {
			cookies.set(name, c.value, {
				path: c.path ?? '/',
				maxAge: c['max-age'],
				httpOnly: c.httponly ?? true,
				secure: c.secure ?? false,
				sameSite: 'lax'
			});
		}
	}
}

export async function readUserId(event: RequestEvent): Promise<string | null> {
	if (!event.cookies.getAll().some((c) => c.name.endsWith('session_token'))) return null;
	const auth = await getAuth(event.url.origin);
	const { headers, response } = await auth.api.getSession({
		headers: event.request.headers,
		returnHeaders: true
	});
	copyCookies(headers, event);
	return response?.user.id ?? null;
}

/** Lewat `handler`, bukan `auth.api`, karena hanya jalur ini yang dibatasi jumlah percobaannya. */
async function post(event: RequestEvent, path: string, body: object) {
	const auth = await getAuth(event.url.origin);
	const origin = String(auth.options.baseURL);
	const headers = new Headers({
		'content-type': 'application/json',
		origin,
		cookie: event.request.headers.get('cookie') ?? '',
		'user-agent': event.request.headers.get('user-agent') ?? '',
		// Railway mengisi x-real-ip dengan alamat pengunjung yang sebenarnya.
		[IP_HEADER]: event.request.headers.get('x-real-ip') ?? event.getClientAddress()
	});
	const response = await auth.handler(
		new Request(`${origin}/api/auth${path}`, { method: 'POST', headers, body: JSON.stringify(body) })
	);
	if (response.ok) copyCookies(response.headers, event);
	return response;
}

const BUSY = 'Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.';
const BROKEN = 'Akun belum bisa diproses. Coba lagi sebentar lagi.';

export async function readUser(event: RequestEvent) {
	const auth = await getAuth(event.url.origin);
	const session = await auth.api.getSession({ headers: event.request.headers });
	return session && { id: session.user.id, name: session.user.name, email: session.user.email };
}

/** Mengembalikan pesan kesalahan, atau null bila berhasil. */
export async function signIn(event: RequestEvent, email: string, password: string) {
	const { ok, status } = await post(event, '/sign-in/email', { email, password });
	if (ok) return null;
	if (status === 429) return BUSY;
	return status < 500 ? 'Email atau kata sandi salah.' : BROKEN;
}

export async function signUp(
	event: RequestEvent,
	account: { name: string; email: string; password: string }
): Promise<{ userId: string; message: null } | { userId: null; message: string }> {
	const response = await post(event, '/sign-up/email', account);
	if (response.ok) return { userId: (await response.json()).user.id, message: null };
	if (response.status === 429) return { userId: null, message: BUSY };
	const { code } = await response.json().catch(() => ({ code: '' }));
	const taken = String(code).startsWith('USER_ALREADY_EXISTS');
	return { userId: null, message: taken ? 'Email ini sudah terdaftar. Silakan masuk.' : BROKEN };
}

export const signOut = (event: RequestEvent) => post(event, '/sign-out', {});
