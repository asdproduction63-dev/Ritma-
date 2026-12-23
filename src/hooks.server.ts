import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { readUserId } from '#lib/server/login.ts';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.userId = await readUserId(event);
	if (!event.locals.userId && /^\/\((app|pelatih|ortu)\)/.test(event.route.id ?? '')) {
		// Setelah menyimpan formulir, kembali ke halamannya, bukan mengulang pengiriman.
		const next = event.url.pathname + (event.request.method === 'GET' ? event.url.search : '');
		redirect(303, next === '/' ? '/masuk' : `/masuk?ke=${encodeURIComponent(next)}`);
	}
	return resolve(event);
};
