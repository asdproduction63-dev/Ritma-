<script lang="ts">
	import FilterSelect from '#lib/components/FilterSelect.svelte';
	import LoadError from '#lib/components/LoadError.svelte';
	import ScheduleList from '#lib/components/jadwal/ScheduleList.svelte';
	import { addDays, longDate, weekRange } from '#lib/format.ts';
	import { scheduleDates, scheduleHref, switchView } from '#lib/schedule.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const query = $derived(data.query);
	const isDay = $derived(query.view === 'hari');
	const unit = $derived(isDay ? 'Hari' : 'Minggu');
	const period = $derived(isDay ? longDate(query.date) : weekRange(query.date));
	const dates = $derived(scheduleDates(query));
	const isCurrent = $derived(dates.includes(data.today));
	const team = $derived(data.teams.find((t) => t.id === query.teamId));

	const move = (days: number) =>
		scheduleHref({ ...query, date: addDays(query.date, days) }, data.today);
	const viewHref = (view: 'hari' | 'minggu') =>
		scheduleHref(switchView(query, view, data.today), data.today);
	const createHref = $derived(scheduleHref(query, data.today).replace('/jadwal', '/jadwal/buat'));
	const views = [
		{ id: 'hari', label: 'Harian' },
		{ id: 'minggu', label: 'Mingguan' }
	] as const;
	const outlined =
		'inline-flex min-h-11 items-center justify-center rounded-base border-2 border-pine px-2 text-center font-semibold hover:bg-mint active:bg-line sm:px-4';
	const textLink =
		'inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line';
</script>

<svelte:head>
	<title>Jadwal latihan | Ritma</title>
</svelte:head>

{#if data.justSaved}
	<p role="status" class="mb-6 rounded-base bg-mint px-4 py-3 font-semibold">
		Jadwal baru sudah tersimpan.
	</p>
{/if}
<div class="flex flex-wrap items-center justify-between gap-4">
	<h1 class="text-4xl sm:text-5xl">Jadwal latihan</h1>
	<a
		href={createHref}
		class="inline-flex min-h-11 items-center rounded-base bg-pine px-5 font-semibold text-mint hover:bg-moss active:bg-pine"
	>
		Buat jadwal
	</a>
</div>
<p class="mt-2 text-lg" aria-live="polite">
	{isCurrent ? `${unit} ini, ` : ''}{period}
</p>
{#if data.usesSampleData}
	<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
{/if}

<div class="mt-6 flex flex-wrap items-end gap-x-8 gap-y-4" data-sveltekit-reset="false">
	<nav aria-label="Pilih tampilan">
		<ul class="flex">
			{#each views as view (view.id)}
				<li class="-ml-0.5 first:ml-0">
					<a
						href={viewHref(view.id)}
						aria-current={query.view === view.id ? 'true' : undefined}
						class={[
							'inline-flex min-h-11 items-center border-2 border-pine px-4 font-semibold',
							view.id === 'hari' ? 'rounded-l-base' : 'rounded-r-base',
							query.view === view.id
								? 'bg-pine text-mint underline underline-offset-4'
								: 'hover:bg-mint active:bg-line'
						]}
					>
						{view.label}
					</a>
				</li>
			{/each}
		</ul>
	</nav>

	<form action="/jadwal" class="w-full sm:w-auto">
		{#if isDay}<input type="hidden" name="tampilan" value="hari" />{/if}
		<input type="hidden" name="tanggal" value={query.date} />
		<FilterSelect
			name="kelompok"
			label="Kelompok"
			value={query.teamId ?? ''}
			options={[
				{ value: '', label: 'Semua kelompok' },
				...data.teams.map((t) => ({ value: t.id, label: t.name }))
			]}
		/>
		<noscript><button class={outlined}>Terapkan</button></noscript>
	</form>

	<nav aria-label="Pilih {unit.toLowerCase()}" class="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto sm:flex-wrap">
		<a class={outlined} href={move(isDay ? -1 : -7)}>{unit} sebelumnya</a>
		<a class={outlined} href={move(isDay ? 1 : 7)}>{unit} berikutnya</a>
		{#if !isCurrent}
			<a
				class="{textLink} col-span-2 justify-self-start"
				href={scheduleHref({ ...query, date: data.today }, data.today)}
			>
				Kembali ke {unit.toLowerCase()} ini
			</a>
		{/if}
	</nav>
</div>

<div class="mt-8">
	{#await data.sessions}
		<p role="status" class="text-lg">Memuat jadwal latihan...</p>
		<div class="mt-6 h-96 rounded-base bg-mint" aria-hidden="true"></div>
	{:then sessions}
		{#if sessions.length === 0}
			<p class="max-w-prose text-lg">
				Belum ada latihan{team ? ` ${team.name}` : ''} pada {period}. Pilih {unit.toLowerCase()} lain{team
					? ' atau tampilkan semua kelompok'
					: ''} untuk melihat jadwal yang sudah dibuat.
			</p>
			{#if team}
				<a
					class="{textLink} mt-2 -ml-2"
					href={scheduleHref({ ...query, teamId: null }, data.today)}
				>
					Tampilkan semua kelompok
				</a>
			{/if}
		{:else}
			<ScheduleList {sessions} {dates} today={data.today} now={data.now} />
		{/if}
	{:catch}
		<LoadError
			title="Jadwal gagal dimuat"
			retryHref={scheduleHref(query, data.today)}
			retryLabel="Muat ulang jadwal"
		/>
	{/await}
</div>

<a class="{textLink} mt-8 -ml-2" href="/riwayat/absensi">Lihat riwayat absensi per tahun</a>
