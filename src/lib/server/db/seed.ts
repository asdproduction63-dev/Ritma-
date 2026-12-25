import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { addDays } from '../../format.ts';
import * as s from './schema.ts';
import type { Database } from './types.ts';

export const DEMO_CLUB_ID = 'klub-contoh';
export const DEMO_ADMIN_ID = 'pengurus-contoh';
/** Hanya ada di database lokal pengembangan. */
export const DEMO_LOGIN = { email: 'pengurus@example.com', password: 'contoh-lokal-saja' };

export const DEMO_PARENT_LOGIN = { email: 'orangtua@example.com', password: 'contoh-lokal-saja' };
const DEMO_PARENT_ID = 'orangtua-contoh';

const absentStatuses = ['izin', 'sakit', 'alpa'] as const;

/** Aman dijalankan berulang. Pengguna contoh yang belum punya kata sandi dibuatkan satu. */
export async function ensureDemoLogin(db: Database) {
	const [user] = await db.select().from(s.users).where(eq(s.users.id, DEMO_ADMIN_ID));
	if (!user) return;
	const has = await db.$count(s.authAccounts, eq(s.authAccounts.userId, DEMO_ADMIN_ID));
	if (has > 0) return;
	await db.insert(s.authAccounts).values({
		userId: DEMO_ADMIN_ID,
		accountId: DEMO_ADMIN_ID,
		providerId: 'credential',
		password: await hashPassword(DEMO_LOGIN.password)
	});
}

/** Akun orang tua contoh untuk satu anak contoh. Aman dijalankan berulang. */
export async function ensureDemoParent(db: Database) {
	const athlete = await db.$count(s.athletes, eq(s.athletes.id, 'u10-1'));
	const exists = await db.$count(s.users, eq(s.users.email, DEMO_PARENT_LOGIN.email));
	if (athlete === 0 || exists > 0) return;
	const password = await hashPassword(DEMO_PARENT_LOGIN.password);
	const userId = DEMO_PARENT_ID;
	const name = 'Orang Tua Contoh';
	await db.transaction(async (tx) => {
		await tx.insert(s.users).values({ id: userId, name, email: DEMO_PARENT_LOGIN.email });
		await tx
			.insert(s.authAccounts)
			.values({ userId, accountId: userId, providerId: 'credential', password });
		await tx.insert(s.clubMembers).values({ clubId: DEMO_CLUB_ID, userId, role: 'parent' });
		await tx
			.insert(s.athleteGuardians)
			.values({ athleteId: 'u10-1', userId, name, relation: 'wali' });
	});
}

/** Mengisi data contoh dengan tanggal relatif terhadap `today`. */
export async function seedDemo(db: Database, today: string) {
	const clubId = DEMO_CLUB_ID;
	await db.transaction(async (tx) => {
		await tx
			.insert(s.users)
			.values({ id: DEMO_ADMIN_ID, name: 'Pengurus Contoh', email: 'pengurus@example.com' });
		await tx
			.insert(s.clubs)
			.values({ id: clubId, name: 'Klub Contoh', sportType: 'futsal', city: 'Kota Contoh' });
		await tx.insert(s.clubMembers).values({ clubId, userId: DEMO_ADMIN_ID, role: 'admin' });
		await tx.insert(s.coaches).values([
			{ id: 'pelatih-a', clubId, name: 'Pelatih A' },
			{ id: 'pelatih-b', clubId, name: 'Pelatih B' },
			{ id: 'pelatih-c', clubId, name: 'Pelatih C' }
		]);
		const teams = [
			{ id: 'u10', clubId, name: 'U-10 Futsal', coachId: 'pelatih-a', size: 14 },
			{ id: 'u13', clubId, name: 'U-13 Futsal', coachId: 'pelatih-b', size: 16 },
			{ id: 'basket', clubId, name: 'Senior Basket', levelName: 'Pemula, Menengah, Mahir', coachId: 'pelatih-c', size: 12 }
		];
		await tx.insert(s.teams).values(teams.map(({ size: _, ...team }) => team));
		await tx.insert(s.athletes).values(
			teams.flatMap((team) =>
				Array.from({ length: team.size }, (_, i) => ({
					id: `${team.id}-${i + 1}`,
					clubId,
					teamId: team.id,
					fullName: `Anak Contoh ${team.name} ${i + 1}`,
					birthDate: '2015-01-01',
					gender: i % 2 ? ('P' as const) : ('L' as const),
					joinedAt: addDays(today, -200)
				}))
			)
		);

		const session = (
			id: string,
			teamId: string,
			coachId: string,
			title: string,
			daysAgo: number,
			startTime: string,
			endTime: string,
			location = 'Lapangan 1'
		) => ({ id, clubId, teamId, coachId, title, date: addDays(today, -daysAgo), startTime, endTime, location });
		await tx.insert(s.trainingSessions).values([
			session('s1', 'u10', 'pelatih-a', 'Passing dan kontrol bola', 0, '07:00', '08:30'),
			session('s2', 'u13', 'pelatih-b', 'Latihan bertahan', 0, '15:30', '17:00'),
			session('s3', 'basket', 'pelatih-c', 'Gim internal', 0, '19:00', '21:00', 'GOR utama'),
			session('p1', 'basket', 'pelatih-c', 'Latihan tembakan', 1, '19:00', '21:00', 'GOR utama'),
			session('p2', 'u13', 'pelatih-b', 'Latihan menyerang', 2, '15:30', '17:00'),
			session('p3', 'u10', 'pelatih-a', 'Latihan dribel', 3, '07:00', '08:30'),
			session('p4', 'basket', 'pelatih-c', 'Latihan fisik', 5, '19:00', '21:00', 'GOR utama'),
			// Sengaja belum diabsen, supaya sesi lampau yang terlewat juga bisa dilihat.
			session('p5', 'u13', 'pelatih-b', 'Latihan umpan panjang', 6, '15:30', '17:00'),
			session('p6', 'u10', 'pelatih-a', 'Gim kecil', 8, '07:00', '08:30'),
			session('p7', 'u13', 'pelatih-b', 'Latihan bertahan', 9, '15:30', '17:00'),
			session('p8', 'basket', 'pelatih-c', 'Latihan tembakan', 12, '19:00', '21:00', 'GOR utama'),
			session('n1', 'u10', 'pelatih-a', 'Latihan dribel', -2, '07:00', '08:30'),
			{
				...session('n2', 'u13', 'pelatih-b', 'Latihan menyerang', -3, '15:30', '17:00'),
				note: 'Bawa rompi latihan.'
			},
			session('n3', 'basket', 'pelatih-c', 'Gim internal', -5, '19:00', '21:00', 'GOR utama'),
			session('n4', 'u10', 'pelatih-a', 'Passing dan kontrol bola', -7, '07:00', '08:30'),
			session('n5', 'u13', 'pelatih-b', 'Latihan fisik', -10, '15:30', '17:00')
		]);
		const present = [
			['s1', 'u10', 12, 14],
			['p1', 'basket', 9, 12],
			['p2', 'u13', 15, 16],
			['p3', 'u10', 8, 14],
			['p4', 'basket', 11, 12],
			['p6', 'u10', 13, 14],
			['p7', 'u13', 12, 16],
			['p8', 'basket', 12, 12]
		] as const;
		await tx.insert(s.attendances).values(
			present.flatMap(([sessionId, teamId, count, total]) =>
				Array.from({ length: total }, (_, i) => ({
					sessionId,
					athleteId: `${teamId}-${i + 1}`,
					status: i < count ? ('hadir' as const) : absentStatuses[(i - count) % 3],
					recordedBy: DEMO_ADMIN_ID
				}))
			)
		);

		const invoice = (athleteId: string, dueInDays: number, amount: number, paidAmount = 0) => {
			const dueDate = addDays(today, dueInDays);
			const [periodYear, periodMonth] = dueDate.split('-').map(Number);
			const status =
				paidAmount === 0
					? ('belum_bayar' as const)
					: paidAmount < amount
						? ('sebagian' as const)
						: ('lunas' as const);
			return { clubId, athleteId, periodMonth, periodYear, amount, paidAmount, dueDate, status };
		};
		const invoices = await tx
			.insert(s.invoices)
			.values([
			invoice('u13-1', -43, 150_000),
			invoice('u10-1', -13, 150_000, 50_000),
			invoice('basket-1', -13, 200_000),
			invoice('u10-2', 0, 150_000),
			invoice('u13-2', 5, 150_000, 100_000),
			invoice('u13-3', 5, 150_000),
			invoice('basket-2', 5, 200_000),
			invoice('u10-3', -13, 150_000, 150_000)
			])
			.returning();
		await tx.insert(s.payments).values(
			invoices
				.filter((i) => i.paidAmount > 0)
				.map((i) => ({
					invoiceId: i.id,
					amount: i.paidAmount,
					paidAt: addDays(today, -4),
					method: 'transfer' as const,
					recordedBy: DEMO_ADMIN_ID
				}))
		);
	});
}
