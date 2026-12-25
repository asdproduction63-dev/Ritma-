// Dijalankan Vercel sebelum build (lihat vercel.json). Sengaja tidak memakai drizzle-kit,
// supaya tidak bergantung pada paket pengembangan.
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

// Deploy preview tidak boleh mengubah tabel, karena bisa saja memakai database produksi.
if (process.env.VERCEL && process.env.VERCEL_ENV !== 'production') {
	console.log('Bukan deploy produksi, migrasi dilewati.');
	process.exit(0);
}

// Neon menyarankan migrasi lewat koneksi langsung, bukan lewat pooler.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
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
