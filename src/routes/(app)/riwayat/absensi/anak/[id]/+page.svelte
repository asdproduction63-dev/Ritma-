<script lang="ts">
	import { byMonth } from '#lib/archive.ts';
	import { attendanceStatuses } from '#lib/attendance.ts';
	import FilterSelect from '#lib/components/FilterSelect.svelte';
	import MonthGroup from '#lib/components/riwayat/MonthGroup.svelte';
	import { dayName, shortDate } from '#lib/format.ts';
	import { countAttendance, type AttendedSession } from '#lib/parent.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const athlete = $derived(data.athlete);
	const counts = $derived(countAttendance(data.sessions));
	const label = (status: AttendedSession['status']) =>
		attendanceStatuses.find((s) => s.id === status)?.label;
	const summary = (sessions: AttendedSession[]) =>
		`${sessions.filter((s) => s.status === 'hadir').length} hadir dari ${sessions.length} latihan`;
	const link =
		'-ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line';
</script>

<svelte:head><title>Kehadiran {athlete.name} | Ritma</title></svelte:head>

<a href="/riwayat/absensi" class={link}>Kembali ke riwayat absensi</a>
<h1 class="mt-2 text-3xl wrap-anywhere sm:text-5xl">Kehadiran {athlete.name}</h1>
<p class="mt-2 text-lg">
	{athlete.teamName ?? 'Belum ada kelompok'}{athlete.status === 'aktif' ? '' : ', nonaktif'}
</p>

<div class="mt-6 max-w-2xl">
	{#if data.sessions.length === 0}
		<p class="text-lg">Belum ada absensi yang tersimpan untuk anak ini.</p>
	{:else}
		<form data-sveltekit-reset="false" class="flex flex-wrap items-end gap-3">
			<FilterSelect
				name="tahun"
				label="Tahun"
				value={String(data.year)}
				options={data.years.map((y) => ({ value: String(y), label: String(y) }))}
			/>
			<noscript>
				<button class="min-h-11 rounded-base border-2 border-pine px-4 font-semibold">Terapkan</button>
			</noscript>
		</form>
		<dl class="mt-6 grid grid-cols-4 rounded-base bg-pine px-4 py-4 text-mint sm:px-6">
			{#each counts as item (item.id)}
				<div class="flex flex-col-reverse">
					<dt>{item.label}</dt>
					<dd class="text-3xl font-bold tabular-nums">{item.count}</dd>
				</div>
			{/each}
		</dl>
		<h2 class="mt-10 text-2xl">Tiap bulan</h2>
		<ul class="mt-3 divide-y divide-line border-y border-line">
			{#each byMonth(data.sessions, (s) => s.date.slice(0, 7)) as group, i (group.month)}
				<MonthGroup label={group.label} detail={summary(group.items)} open={i === 0}>
					{#each group.items as session (session.id)}
						<li class="flex items-center justify-between gap-x-6 py-3">
							<div class="min-w-0 wrap-anywhere">
								<a
									href="/riwayat/absensi/{session.id}"
									class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
								>
									{dayName(session.date)}, {shortDate(session.date, data.today)}, {session.startTime}
								</a>
								<p class="text-moss">{session.teamName}, {session.title}</p>
							</div>
							<p class={['shrink-0 font-semibold', session.status === 'alpa' && 'text-late']}>
								{label(session.status)}
							</p>
						</li>
					{/each}
				</MonthGroup>
			{/each}
		</ul>
	{/if}
</div>
