import { dev } from '$app/env';
import { DATABASE_URL } from '$app/env/private';
import { attachDatabasePool } from '@vercel/functions';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import type { Database } from './types.ts';

/** Database lokal berisi data contoh, hanya saat pengembangan tanpa DATABASE_URL. */
export const usesLocalDatabase = dev && !DATABASE_URL;

async function connect(): Promise<Database> {
	if (DATABASE_URL) {
		// Di Vercel tiap server punya koneksi sendiri, jadi dibatasi dan dilepas saat menganggur,
		// termasuk sebelum Vercel menidurkan servernya.
		// `prepare: false` supaya aman lewat connection pooler.
		const client = postgres(DATABASE_URL, { max: 5, idle_timeout: 5, prepare: false });
		attachDatabasePool(client);
		return drizzle(client, { casing: 'snake_case' });
	}
	if (dev) return (await import('./local.ts')).openLocalDatabase('.data/ritma');
	throw new Error('DATABASE_URL belum diisi.');
}

// Disimpan di globalThis supaya HMR tidak membuka koneksi baru setiap kali file berubah.
const store = globalThis as typeof globalThis & { ritmaDb?: Promise<Database> };

export function getDb() {
	store.ritmaDb ??= connect().catch((error) => {
		store.ritmaDb = undefined;
		throw error;
	});
	return store.ritmaDb;
}
