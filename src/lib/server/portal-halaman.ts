import { timeInJakarta, todayInJakarta } from '../format.ts';
import type { ChildOverview } from '../parent.ts';
import type { Child } from './access.ts';
import type { Database } from './db/types.ts';
import { withForcedState } from './forced-state.ts';
import { getChildFacts, getChildInvoices, getChildSchedule } from './portal.ts';
import { getReportHistory } from './rapor.ts';

const noFacts = {
	isActive: true,
	birthDate: null,
	coachName: null,
	level: null,
	nextSession: null,
	attendance: { present: 0, total: 0 },
	openInvoices: null,
	latestReport: null
};

const profile = ({ id, name, teamName, clubName }: Child) => ({ id, name, teamName, clubName });

/** `child` harus berasal dari `requireChild` atau `requireParent`. */
export async function getChildOverview(db: Database, child: Child): Promise<ChildOverview> {
	const [facts, history] = await Promise.all([
		getChildFacts(db, child, todayInJakarta(), timeInJakarta()),
		getReportHistory(db, child.clubId, child.id)
	]);
	return { ...profile(child), ...facts, latestReport: history?.reports[0] ?? null };
}

/** Isi halaman utama orang tua. */
export async function loadParentHome(db: Database, children: Child[], url: URL) {
	return {
		today: todayInJakarta(),
		children: await Promise.all(
			children.map((child) =>
				withForcedState(url, { ...profile(child), ...noFacts }, () => getChildOverview(db, child))
			)
		)
	};
}

export async function loadChildSchedule(db: Database, child: Child, url: URL) {
	const today = todayInJakarta();
	const schedule = await withForcedState(url, { upcoming: [], attended: [] }, () =>
		getChildSchedule(db, child, today, timeInJakarta())
	);
	return { today, ...schedule };
}

export async function loadChildInvoices(db: Database, child: Child, url: URL) {
	return {
		today: todayInJakarta(),
		invoices: await withForcedState(url, [], () => getChildInvoices(db, child))
	};
}
