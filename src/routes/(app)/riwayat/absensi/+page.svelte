<script lang="ts">
	import { archiveHref, attendanceRate, byMonth, type ArchivedSession } from '#lib/archive.ts';
	import { attendanceStatuses } from '#lib/attendance.ts';
	import AttendanceTotal from '#lib/components/riwayat/AttendanceTotal.svelte';
	import ArchivePage from '#lib/components/riwayat/ArchivePage.svelte';
	import MonthGroup from '#lib/components/riwayat/MonthGroup.svelte';
	import { dayName, shortDate } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const summary = (sessions: ArchivedSession[]) =>
		`${sessions.length} latihan, ${attendanceRate(sessions).percent}% hadir`;
	const counts = (session: ArchivedSession) =>
		attendanceStatuses
			.filter(({ id }) => session.counts[id] > 0)
			.map(({ id }) => `${session.counts[id]} ${id}`)
			.join(', ');
</script>

<ArchivePage
	title="Riwayat absensi"
	base="/riwayat/absensi"
	{...data}
	emptyText="Belum ada absensi yang tersimpan untuk pilihan ini."
	start={{
		text: 'Absensi yang sudah diisi tersimpan di sini per bulan. Klub ini belum punya absensi.',
		href: '/jadwal',
		label: 'Buka jadwal latihan'
	}}
>
	{#snippet children(sessions)}
		<AttendanceTotal {sessions} />
		<h2 class="mt-10 text-2xl">Tiap bulan</h2>
		<ul class="mt-3 divide-y divide-line border-y border-line">
			{#each byMonth(sessions, (s) => s.date.slice(0, 7)) as group, i (group.month)}
				<MonthGroup label={group.label} detail={summary(group.items)} open={i === 0}>
					{#each group.items as session (session.id)}
						<li>
							<a
								href={archiveHref(`/riwayat/absensi/${session.id}`, data.query)}
								class="group flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 hover:bg-mint active:bg-line"
							>
								<span class="min-w-0 wrap-anywhere">
									<span class="block font-semibold underline underline-offset-4 group-hover:decoration-4">
										{dayName(session.date)}, {shortDate(session.date, data.today)}, {session.startTime}
									</span>
									<span class="block text-moss">{session.teamName}, {session.title}</span>
								</span>
								<span class="tabular-nums">{counts(session)}</span>
							</a>
						</li>
					{/each}
				</MonthGroup>
			{/each}
		</ul>
	{/snippet}
</ArchivePage>
