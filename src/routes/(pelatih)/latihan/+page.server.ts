import { addDays, isIsoDate, timeInJakarta, todayInJakarta, weekStart } from '#lib/format.ts';
import { sessionState } from '#lib/schedule.ts';
import { requireCoach } from '#lib/server/guard.ts';
import { listSessions } from '#lib/server/jadwal.ts';
import type { PageServerLoad } from './$types';

/** Absensi yang terlewat lebih lama dari ini tidak lagi diingatkan. */
const REMIND_DAYS = 30;

export const load: PageServerLoad = async ({ locals, url }) => {
	const { db, coach } = await requireCoach(locals);
	const today = todayInJakarta();
	const now = timeInJakarta();
	const asked = url.searchParams.get('minggu') ?? '';
	const start = weekStart(isIsoDate(asked) ? asked : today);
	const [recent, week] = await Promise.all([
		listSessions(db, coach.clubId, {
			from: addDays(today, -REMIND_DAYS),
			to: today,
			coachId: coach.id
		}),
		listSessions(db, coach.clubId, { from: start, to: addDays(start, 6), coachId: coach.id })
	]);
	return {
		today,
		now,
		coachName: coach.name,
		start,
		todaySessions: recent.filter((s) => s.date === today),
		overdue: recent.filter((s) => s.date < today && sessionState(s, today, now) === 'perlu-diabsen'),
		week
	};
};
