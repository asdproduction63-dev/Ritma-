import type { Handle } from '@sveltejs/kit/hooks';
import { usesLocalDatabase } from '#lib/server/db/index.ts';

// TODO: ambil dari sesi Better Auth saat task login dikerjakan.
// Sampai saat itu hanya database lokal pengembangan yang punya pengguna; selain itu semua ditolak.
export const handle: Handle = ({ event, resolve }) => {
	event.locals.userId = usesLocalDatabase ? 'pengurus-contoh' : null;
	return resolve(event);
};
