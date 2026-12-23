import { mkdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { todayInJakarta } from '../../format.ts';
import { clubs } from './schema.ts';
import { ensureDemoLogin, ensureDemoParent, seedDemo } from './seed.ts';

/** Tanpa `directory`, database hanya hidup di memori (untuk tes). */
export async function openLocalDatabase(directory?: string) {
	if (directory) await mkdir(directory, { recursive: true });
	const db = drizzle(new PGlite(directory), { casing: 'snake_case' });
	await migrate(db, { migrationsFolder: 'drizzle' });
	if (directory && (await db.$count(clubs)) === 0) await seedDemo(db, todayInJakarta());
	if (directory) {
		await ensureDemoLogin(db);
		await ensureDemoParent(db);
	}
	return db;
}
