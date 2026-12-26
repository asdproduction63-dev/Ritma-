import { z } from 'zod';
import { readForm, type Errors } from './account-form.ts';
import { isIsoDate } from './format.ts';
import { levelsError } from './levels.ts';

const required = (max: number, empty: string) =>
	z.string().trim().min(1, empty).max(max, `Paling panjang ${max} huruf.`);
const orNull = (value: string) => value || null;
const optional = (max: number) =>
	z.string().trim().max(max, `Paling panjang ${max} huruf.`).transform(orNull);
const phone = z
	.string()
	.trim()
	.regex(/^(\+?[\d\s-]{8,20})?$/, 'Isi nomor HP dengan angka, misalnya 0812 3456 7890.')
	.transform(orNull);
const email = z
	.string()
	.trim()
	.toLowerCase()
	.pipe(z.union([z.literal(''), z.email()], 'Isi alamat email yang benar, misalnya nama@contoh.com.'))
	.transform(orNull);
/** Formulir tambah tidak punya kolom status, jadi kosong berarti aktif. */
const status = z
	.enum(['aktif', 'nonaktif', ''], 'Pilih status.')
	.transform((value) => value || 'aktif');
const reference = z.string().transform(orNull);

export const coachSchema = z.object({
	name: required(100, 'Isi nama pelatih.'),
	phone,
	email,
	specialty: optional(100),
	status
});

/** Pengurus yang diundang. */
export const adminSchema = z.object({ name: required(100, 'Isi nama pengurus.'), phone });

export const teamSchema = z.object({
	name: required(100, 'Isi nama kelompok, misalnya "U-10 Futsal".'),
	ageGroup: optional(50),
	levelName: z
		.string()
		.trim()
		.superRefine((value, ctx) => {
			const message = levelsError(value);
			if (message) ctx.addIssue({ code: 'custom', message });
		})
		.transform(orNull),
	coachId: reference,
	status
});

export const athleteSchema = (today: string) =>
	z
		.object({
			fullName: required(100, 'Isi nama lengkap anak.'),
			birthDate: z
				.string()
				.refine(isIsoDate, { message: 'Pilih tanggal lahir.', abort: true })
				.refine((date) => date <= today, 'Tanggal lahir tidak boleh setelah hari ini.')
				.refine((date) => date >= '1920-01-01', 'Periksa lagi tahun lahirnya.'),
			gender: z.enum(['L', 'P'], 'Pilih jenis kelamin.'),
			joinedAt: z.string().refine(isIsoDate, 'Pilih tanggal bergabung.'),
			teamId: reference,
			status
		})
		.refine((a) => a.joinedAt >= a.birthDate, {
			path: ['joinedAt'],
			message: 'Tanggal bergabung harus setelah tanggal lahir.',
			when: ({ issues }) => !issues.some((i) => i.path?.[0] === 'birthDate' || i.path?.[0] === 'joinedAt')
		});

export const relations = [
	{ value: 'ayah', label: 'Ayah' },
	{ value: 'ibu', label: 'Ibu' },
	{ value: 'wali', label: 'Wali' }
] as const;
export const MAX_GUARDIANS = 5;

const guardianSchema = z.object({
	id: z.string(),
	name: required(100, 'Isi nama orang tua atau wali.'),
	relation: z.enum(['ayah', 'ibu', 'wali'], 'Pilih hubungan dengan anak.'),
	phone,
	email
});

export type AdminInput = z.output<typeof adminSchema>;
export type CoachInput = z.output<typeof coachSchema>;
export type TeamInput = z.output<typeof teamSchema>;
export type AthleteInput = z.output<ReturnType<typeof athleteSchema>>;
export type GuardianInput = z.output<typeof guardianSchema>;
export type GuardianValues = Record<keyof GuardianInput, string>;
export const emptyGuardian = (): GuardianValues => ({
	id: '',
	name: '',
	relation: '',
	phone: '',
	email: ''
});

const guardianFields = Object.keys(guardianSchema.shape) as (keyof GuardianInput)[];
const texts = (form: FormData, name: string) =>
	form.getAll(name).map((value) => (typeof value === 'string' ? value : ''));

/** Baris kosong diabaikan. Baris kosong yang punya id berarti wali itu dihapus. */
export function readGuardians(form: FormData) {
	const columns = guardianFields.map((name) => texts(form, `wali-${name}`));
	const count = Math.min(Math.max(...columns.map((c) => c.length)), 50);
	const values = Array.from(
		{ length: count },
		(_, row) =>
			Object.fromEntries(
				guardianFields.map((name, i) => [name, columns[i][row] ?? ''])
			) as GuardianValues
	);
	const save: GuardianInput[] = [];
	const remove: string[] = [];
	const errors: Errors[] = values.map((row) => {
		if (![row.name, row.relation, row.phone, row.email].some((v) => v.trim())) {
			if (row.id) remove.push(row.id);
			return {};
		}
		const result = guardianSchema.safeParse(row);
		if (result.success) {
			save.push(result.data);
			return {};
		}
		const found: Errors = {};
		for (const issue of result.error.issues) found[String(issue.path[0])] ??= issue.message;
		return found;
	});
	const tooMany = save.length > MAX_GUARDIANS;
	return {
		values,
		save,
		remove,
		errors:
			tooMany || errors.some((e) => Object.keys(e).length > 0)
				? errors.map((e, i) =>
						tooMany && i === 0 ? { ...e, name: `Paling banyak ${MAX_GUARDIANS} wali.` } : e
					)
				: null
	};
}

export const readMembers = (form: FormData) => {
	const checked = new Set(texts(form, 'anggota'));
	const before = new Set(texts(form, 'semula'));
	return {
		checked: [...checked],
		// Hanya perubahan yang dikirim, supaya perubahan pengurus lain tidak ikut tertimpa.
		added: [...checked].filter((id) => !before.has(id)),
		removed: [...before].filter((id) => !checked.has(id))
	};
};

export { readForm };
