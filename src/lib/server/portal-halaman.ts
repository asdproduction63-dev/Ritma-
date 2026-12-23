import { timeInJakarta, todayInJakarta } from '../format.ts';
import type { ChildOverview } from '../parent.ts';
import type { Child } from './access.ts';
import { usesLocalDatabase } from './db/index.ts';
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

/** Isi halaman utama orang tua. Rapor masih tiruan sampai tabelnya dibuat. */
export async function loadParentHome(db: Database, children: Child[], url: URL) {
	const today = todayInJakarta();
	const time = timeInJakarta();
	const overview = async (child: Child) => {
		const [facts, history] = await Promise.all([
			getChildFacts(db, child, today, time),
			getReportHistory(db, child.clubId, child.id, today, { sample: usesLocalDatabase })
		]);
		const latestReport = history?.reports[0] ?? null;
		return { ...facts, level: latestReport?.level ?? facts.level, latestReport };
	};
	return {
		today,
		children: await Promise.all(
			children.map(async (child): Promise<ChildOverview> => {
				const { id, name, teamName, clubName } = child;
				const facts = await withForcedState(url, noFacts, () => overview(child));
				return { id, name, teamName, clubName, ...facts };
			})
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
