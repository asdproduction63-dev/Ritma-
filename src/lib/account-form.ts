import { z } from 'zod';

export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128;

const text = (max: number, empty: string) =>
	z.string().trim().min(1, empty).max(max, `Paling panjang ${max} huruf.`);
const optional = (max: number) =>
	z
		.string()
		.trim()
		.max(max, `Paling panjang ${max} huruf.`)
		.transform((value) => value || null);
const email = z
	.string()
	.trim()
	.toLowerCase()
	.pipe(z.email('Isi alamat email yang benar, misalnya nama@contoh.com.'));

export const signInSchema = z.object({
	email,
	password: z.string().min(1, 'Isi kata sandi.')
});

export const passwordSchema = z.object({
	password: z
		.string()
		.min(MIN_PASSWORD, `Kata sandi minimal ${MIN_PASSWORD} huruf atau angka.`)
		.max(MAX_PASSWORD, `Kata sandi paling panjang ${MAX_PASSWORD} huruf.`)
});

export const signUpSchema = z.object({
	name: text(100, 'Isi nama Anda.'),
	email,
	...passwordSchema.shape
});

export const clubSchema = z.object({
	name: text(100, 'Isi nama klub.'),
	sportType: text(50, 'Isi jenis olahraga, misalnya futsal.'),
	city: text(100, 'Isi kota tempat klub berlatih.'),
	address: optional(300),
	description: optional(500)
});

export type Values = Record<string, string>;
export type Errors = Partial<Record<string, string>>;

/** Membaca kolom yang ada di skema. Kesalahan dikembalikan per kolom, satu pesan untuk tiap kolom. */
export const readForm = <S extends z.ZodObject>(schema: S, form: FormData) =>
	readValues(schema, (name) => form.get(name));

/** Yang bukan teks dianggap kosong. */
export function readValues<S extends z.ZodObject>(schema: S, get: (name: string) => unknown) {
	const values: Values = {};
	for (const name of Object.keys(schema.shape)) {
		const value = get(name);
		values[name] = typeof value === 'string' ? value : '';
	}
	const result = schema.safeParse(values);
	// Kata sandi tidak pernah dikirim balik ke halaman.
	const { password: _, ...safe } = values;
	if (result.success) return { data: result.data, values: safe, errors: null };
	const errors: Errors = {};
	for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message;
	return { data: null, values: safe, errors };
}

/** Tujuan setelah masuk. Hanya alamat di dalam aplikasi ini yang diterima. */
export function safeNext(next: string | null) {
	if (!next?.startsWith('/')) return '/';
	const url = new URL(next, 'http://ritma.invalid');
	return url.origin === 'http://ritma.invalid' ? url.pathname + url.search : '/';
}
