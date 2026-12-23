<script lang="ts">
	import { attendanceStatuses } from '#lib/attendance.ts';
	import { dayName, shortDate } from '#lib/format.ts';
	import { countAttendance, HISTORY_DAYS, type AttendedSession } from '#lib/parent.ts';

	let { sessions, today }: { sessions: AttendedSession[]; today: string } = $props();

	const counts = $derived(countAttendance(sessions));
	const label = (status: AttendedSession['status']) =>
		attendanceStatuses.find((s) => s.id === status)?.label;
</script>

<section aria-labelledby="kehadiran">
	<h2 id="kehadiran" class="text-2xl">Riwayat kehadiran</h2>
	{#if sessions.length === 0}
		<p class="mt-2">
			Belum ada absensi dalam {HISTORY_DAYS} hari terakhir. Kehadiran tampil di sini setelah pelatih mengisi absensi.
		</p>
	{:else}
		<p class="mt-1">{sessions.length} latihan dalam {HISTORY_DAYS} hari terakhir.</p>
		<dl class="mt-4 grid grid-cols-4 rounded-base bg-pine px-4 py-4 text-mint sm:px-6">
			{#each counts as item (item.id)}
				<div class="flex flex-col-reverse">
					<dt>{item.label}</dt>
					<dd class="text-3xl font-bold tabular-nums">{item.count}</dd>
				</div>
			{/each}
		</dl>
		<ul class="mt-2 divide-y divide-line border-b border-line">
			{#each sessions as session (session.id)}
				<li class="flex items-baseline justify-between gap-x-6 py-3">
					<div class="min-w-0 wrap-anywhere">
						<p class="font-semibold">
							{dayName(session.date)}, {shortDate(session.date, today)}, {session.startTime}
						</p>
						<p class="text-moss">{session.title}, {session.teamName}</p>
					</div>
					<p class={['shrink-0 font-semibold', session.status === 'alpa' ? 'text-late' : '']}>
						{label(session.status)}
					</p>
				</li>
			{/each}
		</ul>
		{#if counts.some((c) => c.id === 'alpa' && c.count > 0)}
			<p class="mt-3 text-moss">Alpa berarti tidak hadir tanpa kabar.</p>
		{/if}
	{/if}
</section>
