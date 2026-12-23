// Dijalankan Railway sebelum versi baru dinyalakan. Sengaja tidak memakai drizzle-kit,
// karena paket pengembangan belum tentu ada di server.
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) {
	console.error('DATABASE_URL belum diisi.');
	process.exit(1);
}
const client = postgres(url, { max: 1 });
try {
	await migrate(drizzle(client), { migrationsFolder: 'drizzle' });
	console.log('Migrasi database selesai.');
} finally {
	await client.end();
}
