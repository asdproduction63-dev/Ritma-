import { and, asc, between, desc, eq, gt, gte, lte, ne, or, sql } from 'drizzle-orm';
import { addDays } from '../format.ts';
import { ATTENDANCE_DAYS, HISTORY_DAYS, UPCOMING_DAYS, type ChildInvoice, type ChildOverview } from '../parent.ts';
import type { Child } from './access.ts';
import { athletes, attendances, coaches, invoices, payments, teams, trainingSessions } from './db/schema.ts';
import type { Database } from './db/types.ts';

type Facts = Omit<ChildOverview, 'id' | 'name' | 'teamName' | 'clubName' | 'latestReport'>;

type ChildRef = Pick<Child, 'id' | 'clubId'>;

const isChildRow = (child: ChildRef) =>
	and(eq(athletes.id, child.id), eq(athletes.clubId, child.clubId));

function selectUpcoming(db: Database, child: ChildRef, today: string, time: string, until?: string) {
	return db
		.select({
			id: trainingSessions.id,
			title: trainingSessions.title,
			teamName: teams.name,
			date: trainingSessions.date,
			startTime: trainingSessions.startTime,
			endTime: trainingSessions.endTime,
			location: trainingSessions.location,
			coachName: coaches.name
		})
		.from(trainingSessions)
		.innerJoin(teams, eq(teams.id, trainingSessions.teamId))
		.innerJoin(athletes, eq(athletes.teamId, trainingSessions.teamId))
		.leftJoin(coaches, eq(coaches.id, trainingSessions.coachId))
		.where(
			and(
				isChildRow(child),
				eq(athletes.status, 'aktif'),
				eq(trainingSessions.clubId, child.clubId),
				gte(trainingSessions.date, athletes.joinedAt),
				until ? lte(trainingSessions.date, until) : undefined,
				// Sesi yang sedang berjalan masih ditampilkan sampai jam selesainya.
				or(
					gt(trainingSessions.date, today),
					and(eq(trainingSessions.date, today), gt(trainingSessions.endTime, time))
				)
			)
		)
		.orderBy(
			asc(trainingSessions.date),
			asc(trainingSessions.startTime),
			asc(trainingSessions.id)
		);
}

/** Latihan mendatang dan riwayat kehadiran, termasuk dari kelompok lama anak ini. */
export async function getChildSchedule(db: Database, child: ChildRef, today: string, time: string) {
	const [upcoming, attended] = await Promise.all([
		selectUpcoming(db, child, today, time, addDays(today, UPCOMING_DAYS)),
		db
			.select({
				id: trainingSessions.id,
				title: trainingSessions.title,
				teamName: teams.name,
				date: trainingSessions.date,
				startTime: trainingSessions.startTime,
				status: attendances.status
			})
			.from(attendances)
			.innerJoin(trainingSessions, eq(trainingSessions.id, attendances.sessionId))
			.innerJoin(teams, eq(teams.id, trainingSessions.teamId))
			.where(
				and(
					eq(attendances.athleteId, child.id),
					eq(trainingSessions.clubId, child.clubId),
					between(trainingSessions.date, addDays(today, 1 - HISTORY_DAYS), today)
				)
			)
			.orderBy(
				desc(trainingSessions.date),
				desc(trainingSessions.startTime),
				desc(trainingSessions.id)
			)
	]);
	return { upcoming, attended };
}

/**
 * Ringkasan satu anak. `child` harus berasal dari `findChildren`, karena di sanalah
 * hak akses orang tua diperiksa. Semua kueri tetap disaring dengan klub dan anak itu.
 */
export async function getChildFacts(
	db: Database,
	child: ChildRef,
	today: string,
	time: string
): Promise<Facts> {
	const [[athlete], [nextSession], [attendance], [open]] = await Promise.all([
		db
			.select({
				status: athletes.status,
				birthDate: athletes.birthDate,
				level: athletes.currentLevel,
				coachName: coaches.name
			})
			.from(athletes)
			.leftJoin(teams, eq(teams.id, athletes.teamId))
			.leftJoin(coaches, eq(coaches.id, teams.coachId))
			.where(isChildRow(child)),
		selectUpcoming(db, child, today, time).limit(1),
		db
			.select({
				total: sql<number>`count(*)::int`,
				present: sql<number>`(count(*) filter (where ${attendances.status} = 'hadir'))::int`
			})
			.from(attendances)
			.innerJoin(trainingSessions, eq(trainingSessions.id, attendances.sessionId))
			.where(
				and(
					eq(attendances.athleteId, child.id),
					eq(trainingSessions.clubId, child.clubId),
					between(trainingSessions.date, addDays(today, 1 - ATTENDANCE_DAYS), today)
				)
			),
		db
			.select({
				count: sql<number>`count(*)::int`,
				amount: sql<number>`coalesce(sum(${invoices.amount} - ${invoices.paidAmount}), 0)::int`,
				dueDate: sql<string | null>`min(${invoices.dueDate})::text`
			})
			.from(invoices)
			.where(
				and(
					eq(invoices.athleteId, child.id),
					eq(invoices.clubId, child.clubId),
					ne(invoices.status, 'lunas')
				)
			)
	]);
	return {
		isActive: athlete?.status === 'aktif',
		birthDate: athlete?.birthDate ?? null,
		coachName: athlete?.coachName ?? null,
		level: athlete?.level ?? null,
		nextSession: nextSession ?? null,
		attendance,
		openInvoices: open.dueDate ? { ...open, dueDate: open.dueDate } : null
	};
}

/** Semua tagihan anak, periode terbaru lebih dulu, beserta pembayaran yang sudah dicatat. */
export async function getChildInvoices(db: Database, child: ChildRef): Promise<ChildInvoice[]> {
	const isOwn = and(eq(invoices.athleteId, child.id), eq(invoices.clubId, child.clubId));
	const [rows, paid] = await Promise.all([
		db
			.select({
				id: invoices.id,
				periodMonth: invoices.periodMonth,
				periodYear: invoices.periodYear,
				amount: invoices.amount,
				paidAmount: invoices.paidAmount,
				dueDate: invoices.dueDate,
				status: invoices.status
			})
			.from(invoices)
			.where(isOwn)
			.orderBy(desc(invoices.periodYear), desc(invoices.periodMonth)),
		db
			.select({
				invoiceId: payments.invoiceId,
				id: payments.id,
				amount: payments.amount,
				paidAt: payments.paidAt,
				method: payments.method
			})
			.from(payments)
			.innerJoin(invoices, eq(invoices.id, payments.invoiceId))
			.where(isOwn)
			.orderBy(asc(payments.paidAt), asc(payments.createdAt), asc(payments.id))
	]);
	return rows.map((row) => ({
		...row,
		payments: paid
			.filter((p) => p.invoiceId === row.id)
			.map(({ id, amount, paidAt, method }) => ({ id, amount, paidAt, method }))
	}));
}
