<script lang="ts">
	import { page } from '$app/state';
	import { archiveBackHref } from '#lib/archive.ts';
	import { attendanceStatuses, attendanceSummary } from '#lib/attendance.ts';
	import { longDate, timeInJakarta, todayInJakarta } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const session = $derived(data.sheet.session);
	const recorders = $derived(data.recorders);
	const summary = $derived(attendanceSummary(data.sheet));
	const groups = $derived(
		attendanceStatuses
			.map((s) => ({ ...s, athletes: data.sheet.athletes.filter((a) => data.sheet.records[a.id] === s.id) }))
			.filter((g) => g.athletes.length > 0)
	);
	const backHref = $derived(
		archiveBackHref('/riwayat/absensi', page.url.searchParams, Number(session.date.slice(0, 4)))
	);
	const link =
		'inline-flex min-h-11 items-center px-2 -ml-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line';
</script>

<svelte:head><title>Absensi {session.teamName}, {longDate(session.date)} | Ritma</title></svelte:head>

<a href={backHref} class={link}>Kembali ke riwayat absensi</a>
<h1 class="mt-2 text-3xl wrap-anywhere sm:text-5xl">{session.teamName}</h1>
<p class="mt-2 text-lg">
	{longDate(session.date)}, {session.startTime} sampai {session.endTime}
</p>

<dl class="mt-6 grid max-w-2xl gap-x-8 gap-y-3 wrap-anywhere sm:grid-cols-3">
	<div><dt class="text-moss">Latihan</dt><dd class="font-semibold">{session.title}</dd></div>
	<div>
		<dt class="text-moss">Pelatih</dt>
		<dd class="font-semibold">{session.coachName ?? 'Belum ditentukan'}</dd>
	</div>
	<div>
		<dt class="text-moss">Lokasi</dt>
		<dd class="font-semibold">{session.location || 'Belum ditentukan'}</dd>
	</div>
	{#if session.note}
		<div class="sm:col-span-3"><dt class="text-moss">Catatan</dt><dd>{session.note}</dd></div>
	{/if}
</dl>

<div class="mt-8 max-w-2xl">
	<p class="rounded-base bg-pine px-4 py-5 text-lg text-mint sm:px-6">
		<strong class="text-4xl font-bold tabular-nums">{summary.percent}%</strong>
		hadir, {summary.present} dari {summary.total} anak
	</p>
	<p class="mt-3 text-moss wrap-anywhere">
		{recorders.names.length > 0
			? `Diisi oleh ${recorders.names.join(', ')}`
			: 'Nama pengisi tidak tercatat'}{recorders.lastChange
			? `, terakhir diubah ${longDate(todayInJakarta(recorders.lastChange))} pukul ${timeInJakarta(recorders.lastChange)}`
			: ''}.
	</p>
	{#each groups as group (group.id)}
		<section aria-labelledby="status-{group.id}" class="mt-8">
			<h2 id="status-{group.id}" class="text-2xl">{group.label} ({group.athletes.length})</h2>
			<ul class="mt-3 divide-y divide-line border-y border-line">
				{#each group.athletes as athlete (athlete.id)}
					<li>
						<a
							href="/riwayat/absensi/anak/{athlete.id}"
							class="flex min-h-12 items-center wrap-anywhere underline underline-offset-4 hover:bg-mint active:bg-line"
						>
							{athlete.name}
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
	<a href="/jadwal/{session.id}/absensi" class="{link} mt-6">Ubah absensi</a>
</div>
