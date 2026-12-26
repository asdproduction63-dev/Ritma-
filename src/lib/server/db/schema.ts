import { sql } from 'drizzle-orm';
import {
	bigint,
	boolean,
	check,
	date,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uniqueIndex
} from 'drizzle-orm/pg-core';

const id = () =>
	text()
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = createdAt;

export const users = pgTable('users', {
	id: id(),
	name: text().notNull(),
	email: text().notNull().unique(),
	phone: text(),
	emailVerified: boolean().notNull().default(false),
	image: text(),
	createdAt: createdAt(),
	updatedAt: updatedAt()
});

// Tiga tabel berikut dikelola Better Auth. Nama kolomnya ditentukan pustaka itu.
export const authSessions = pgTable(
	'auth_sessions',
	{
		id: id(),
		userId: text()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		token: text().notNull().unique(),
		expiresAt: timestamp({ withTimezone: true }).notNull(),
		ipAddress: text(),
		userAgent: text(),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [index('auth_sessions_user_idx').on(t.userId)]
);

/** Kata sandi disimpan di sini dalam bentuk hash. */
export const authAccounts = pgTable(
	'auth_accounts',
	{
		id: id(),
		userId: text()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		accountId: text().notNull(),
		providerId: text().notNull(),
		accessToken: text(),
		refreshToken: text(),
		idToken: text(),
		accessTokenExpiresAt: timestamp({ withTimezone: true }),
		refreshTokenExpiresAt: timestamp({ withTimezone: true }),
		scope: text(),
		password: text(),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		index('auth_accounts_user_idx').on(t.userId),
		uniqueIndex('auth_accounts_provider_idx').on(t.providerId, t.accountId)
	]
);

export const authVerifications = pgTable(
	'auth_verifications',
	{
		id: id(),
		identifier: text().notNull(),
		value: text().notNull(),
		expiresAt: timestamp({ withTimezone: true }).notNull(),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [index('auth_verifications_identifier_idx').on(t.identifier)]
);

/** Hitungan percobaan masuk dan daftar per alamat IP. */
export const authRateLimits = pgTable('auth_rate_limits', {
	id: id(),
	key: text().notNull().unique(),
	count: integer().notNull(),
	lastRequest: bigint({ mode: 'number' }).notNull()
});

export const clubs = pgTable('clubs', {
	id: id(),
	name: text().notNull(),
	sportType: text().notNull(),
	city: text().notNull(),
	address: text(),
	logoUrl: text(),
	description: text(),
	createdAt: createdAt()
});

const clubId = () =>
	text()
		.notNull()
		.references(() => clubs.id, { onDelete: 'cascade' });

export const coaches = pgTable(
	'coaches',
	{
		id: id(),
		clubId: clubId(),
		userId: text().references(() => users.id, { onDelete: 'set null' }),
		name: text().notNull(),
		phone: text(),
		email: text(),
		specialty: text(),
		isActive: boolean().notNull().default(true),
		createdAt: createdAt()
	},
	(t) => [index('coaches_club_idx').on(t.clubId), index('coaches_user_idx').on(t.userId)]
);

/** Satu undangan per pelatih. Tautan baru menggantikan yang lama, dan baris dihapus setelah dipakai. */
export const coachInvitations = pgTable('coach_invitations', {
	id: id(),
	coachId: text()
		.notNull()
		.unique()
		.references(() => coaches.id, { onDelete: 'cascade' }),
	/** Hanya hash yang disimpan, jadi isi database tidak bisa dipakai untuk menerima undangan. */
	tokenHash: text().notNull().unique(),
	expiresAt: timestamp({ withTimezone: true }).notNull(),
	createdBy: text().references(() => users.id, { onDelete: 'set null' }),
	createdAt: createdAt()
});

export const adminInvitations = pgTable(
	'admin_invitations',
	{
		id: id(),
		clubId: clubId(),
		name: text().notNull(),
		tokenHash: text().notNull().unique(),
		expiresAt: timestamp({ withTimezone: true }).notNull(),
		createdBy: text().references(() => users.id, { onDelete: 'set null' }),
		createdAt: createdAt()
	},
	(t) => [index('admin_invitations_club_idx').on(t.clubId)]
);

export const teams = pgTable(
	'teams',
	{
		id: id(),
		clubId: clubId(),
		name: text().notNull(),
		ageGroup: text(),
		levelName: text(),
		coachId: text().references(() => coaches.id, { onDelete: 'set null' }),
		isActive: boolean().notNull().default(true),
		createdAt: createdAt()
	},
	(t) => [index('teams_club_idx').on(t.clubId), index('teams_coach_idx').on(t.coachId)]
);

export const athletes = pgTable(
	'athletes',
	{
		id: id(),
		clubId: clubId(),
		teamId: text().references(() => teams.id, { onDelete: 'set null' }),
		fullName: text().notNull(),
		birthDate: date({ mode: 'string' }).notNull(),
		gender: text({ enum: ['L', 'P'] }).notNull(),
		photoUrl: text(),
		joinedAt: date({ mode: 'string' }).notNull(),
		currentLevel: text(),
		status: text({ enum: ['aktif', 'nonaktif'] })
			.notNull()
			.default('aktif'),
		createdAt: createdAt()
	},
	(t) => [
		index('athletes_club_status_idx').on(t.clubId, t.status),
		index('athletes_team_idx').on(t.teamId),
		check('athletes_gender_check', sql`${t.gender} in ('L', 'P')`),
		check('athletes_status_check', sql`${t.status} in ('aktif', 'nonaktif')`)
	]
);

export const athleteGuardians = pgTable(
	'athlete_guardians',
	{
		id: id(),
		athleteId: text()
			.notNull()
			.references(() => athletes.id, { onDelete: 'cascade' }),
		userId: text().references(() => users.id, { onDelete: 'set null' }),
		name: text().notNull(),
		relation: text({ enum: ['ayah', 'ibu', 'wali'] }).notNull(),
		phone: text(),
		email: text(),
		createdAt: createdAt()
	},
	(t) => [
		index('athlete_guardians_athlete_idx').on(t.athleteId),
		index('athlete_guardians_user_idx').on(t.userId),
		check('athlete_guardians_relation_check', sql`${t.relation} in ('ayah', 'ibu', 'wali')`)
	]
);

/** Undangan akun portal orang tua, satu per wali. Aturannya sama dengan `coachInvitations`. */
export const guardianInvitations = pgTable('guardian_invitations', {
	id: id(),
	guardianId: text()
		.notNull()
		.unique()
		.references(() => athleteGuardians.id, { onDelete: 'cascade' }),
	tokenHash: text().notNull().unique(),
	expiresAt: timestamp({ withTimezone: true }).notNull(),
	createdBy: text().references(() => users.id, { onDelete: 'set null' }),
	createdAt: createdAt()
});

export const trainingSessions = pgTable(
	'training_sessions',
	{
		id: id(),
		clubId: clubId(),
		// Kelompok yang punya riwayat latihan dinonaktifkan, bukan dihapus.
		teamId: text()
			.notNull()
			.references(() => teams.id),
		coachId: text().references(() => coaches.id, { onDelete: 'set null' }),
		title: text().notNull(),
		date: date({ mode: 'string' }).notNull(),
		startTime: text().notNull(),
		endTime: text().notNull(),
		location: text(),
		note: text(),
		createdBy: text().references(() => users.id, { onDelete: 'set null' }),
		createdAt: createdAt()
	},
	(t) => [
		index('training_sessions_club_date_idx').on(t.clubId, t.date),
		index('training_sessions_team_idx').on(t.teamId),
		check(
			'training_sessions_time_check',
			sql`${t.startTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and ${t.endTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and ${t.endTime} > ${t.startTime}`
		)
	]
);

export const attendances = pgTable(
	'attendances',
	{
		id: id(),
		sessionId: text()
			.notNull()
			.references(() => trainingSessions.id, { onDelete: 'cascade' }),
		athleteId: text()
			.notNull()
			.references(() => athletes.id, { onDelete: 'cascade' }),
		status: text({ enum: ['hadir', 'izin', 'sakit', 'alpa'] }).notNull(),
		note: text(),
		recordedBy: text().references(() => users.id, { onDelete: 'set null' }),
		recordedAt: timestamp({ withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('attendances_session_athlete_idx').on(t.sessionId, t.athleteId),
		index('attendances_athlete_idx').on(t.athleteId),
		check('attendances_status_check', sql`${t.status} in ('hadir', 'izin', 'sakit', 'alpa')`)
	]
);

export const invoices = pgTable(
	'invoices',
	{
		id: id(),
		clubId: clubId(),
		// Anak yang punya tagihan dinonaktifkan, bukan dihapus, supaya catatan uang tetap utuh.
		athleteId: text()
			.notNull()
			.references(() => athletes.id),
		periodMonth: integer().notNull(),
		periodYear: integer().notNull(),
		amount: integer().notNull(),
		paidAmount: integer().notNull().default(0),
		dueDate: date({ mode: 'string' }).notNull(),
		status: text({ enum: ['belum_bayar', 'sebagian', 'lunas'] })
			.notNull()
			.default('belum_bayar'),
		note: text(),
		createdAt: createdAt()
	},
	(t) => [
		index('invoices_club_status_due_idx').on(t.clubId, t.status, t.dueDate),
		// Mencegah tagihan dobel, termasuk saat dua pengurus menyimpan bersamaan.
		uniqueIndex('invoices_athlete_period_idx').on(t.athleteId, t.periodYear, t.periodMonth),
		check('invoices_month_check', sql`${t.periodMonth} between 1 and 12`),
		check('invoices_amount_check', sql`${t.paidAmount} between 0 and ${t.amount}`),
		// Rumusnya sama dengan `statusFor` di billing.ts.
		check(
			'invoices_status_check',
			sql`${t.status} = case when ${t.paidAmount} >= ${t.amount} then 'lunas' when ${t.paidAmount} > 0 then 'sebagian' else 'belum_bayar' end`
		)
	]
);

/** Setiap perubahan di sini harus ikut memperbarui `paidAmount` dan `status` tagihannya dalam satu transaksi. */
export const payments = pgTable(
	'payments',
	{
		id: id(),
		// Tagihan yang sudah menerima uang tidak bisa dihapus begitu saja.
		invoiceId: text()
			.notNull()
			.references(() => invoices.id),
		amount: integer().notNull(),
		paidAt: date({ mode: 'string' }).notNull(),
		method: text({ enum: ['tunai', 'transfer'] }).notNull(),
		proofUrl: text(),
		recordedBy: text().references(() => users.id, { onDelete: 'set null' }),
		note: text(),
		createdAt: createdAt()
	},
	(t) => [
		index('payments_invoice_idx').on(t.invoiceId),
		check('payments_amount_check', sql`${t.amount} > 0`),
		check('payments_method_check', sql`${t.method} in ('tunai', 'transfer')`)
	]
);

/** Satu rapor per anak per bulan. */
export const assessments = pgTable(
	'assessments',
	{
		id: id(),
		clubId: clubId(),
		athleteId: text()
			.notNull()
			.references(() => athletes.id, { onDelete: 'cascade' }),
		/** Kosong bila diisi pengurus yang bukan pelatih. */
		coachId: text().references(() => coaches.id, { onDelete: 'set null' }),
		periodMonth: integer().notNull(),
		periodYear: integer().notNull(),
		level: text().notNull(),
		overallNote: text(),
		createdAt: createdAt()
	},
	(t) => [
		index('assessments_club_period_idx').on(t.clubId, t.periodYear, t.periodMonth),
		uniqueIndex('assessments_athlete_period_idx').on(t.athleteId, t.periodYear, t.periodMonth),
		check('assessments_month_check', sql`${t.periodMonth} between 1 and 12`)
	]
);

export const assessmentItems = pgTable(
	'assessment_items',
	{
		id: id(),
		assessmentId: text()
			.notNull()
			.references(() => assessments.id, { onDelete: 'cascade' }),
		/** Id aspek dari report.ts. Tidak dibatasi di sini supaya daftar aspek bisa bertambah. */
		aspect: text().notNull(),
		score: integer().notNull(),
		note: text()
	},
	(t) => [
		uniqueIndex('assessment_items_assessment_aspect_idx').on(t.assessmentId, t.aspect),
		check('assessment_items_score_check', sql`${t.score} between 1 and 5`)
	]
);

export const clubMembers = pgTable(
	'club_members',
	{
		id: id(),
		clubId: clubId(),
		userId: text()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		role: text({ enum: ['admin', 'coach', 'parent'] }).notNull(),
		status: text({ enum: ['aktif', 'nonaktif'] })
			.notNull()
			.default('aktif'),
		createdAt: createdAt()
	},
	(t) => [
		uniqueIndex('club_members_club_user_role_idx').on(t.clubId, t.userId, t.role),
		index('club_members_user_idx').on(t.userId),
		check('club_members_role_check', sql`${t.role} in ('admin', 'coach', 'parent')`),
		check('club_members_status_check', sql`${t.status} in ('aktif', 'nonaktif')`)
	]
);
