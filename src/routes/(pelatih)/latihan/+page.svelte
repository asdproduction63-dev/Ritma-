<script lang="ts">
	import ScheduleList from '#lib/components/jadwal/ScheduleList.svelte';
	import SessionRow from '#lib/components/jadwal/SessionRow.svelte';
	import { addDays, longDate, shortDate, weekRange, weekStart } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const isThisWeek = $derived(data.start === weekStart(data.today));
	// Hari ini sudah tampil paling atas, jadi tidak diulang di daftar mingguan.
	const dates = $derived(
		Array.from({ length: 7 }, (_, i) => addDays(data.start, i)).filter((d) => d !== data.today)
	);
	const outlined =
		'inline-flex min-h-11 items-center justify-center rounded-base border-2 border-pine px-2 text-center font-semibold hover:bg-mint active:bg-line sm:px-4';
</script>

<svelte:head><title>Latihan saya | Ritma</title></svelte:head>

<h1 class="text-4xl sm:text-5xl">Latihan hari ini</h1>
<p class="mt-2 text-lg wrap-anywhere">{longDate(data.today)}, {data.coachName}</p>
{#if data.usesSampleData}
	<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
{/if}

<div class="mt-6">
	{#if data.todaySessions.length === 0}
		<p class="max-w-prose text-lg">Tidak ada latihan untuk Anda hari ini.</p>
	{:else}
		<ul class="divide-y divide-moss rounded-base bg-pine px-4 py-2 text-mint sm:px-6">
			{#each data.todaySessions as session (session.id)}
				<SessionRow {session} today={data.today} now={data.now} base="/latihan" />
			{/each}
		</ul>
	{/if}
</div>

{#if data.overdue.length > 0}
	<section aria-labelledby="terlewat" class="mt-12">
		<h2 id="terlewat" class="text-2xl">Absensi yang terlewat</h2>
		<ul class="mt-4 divide-y divide-line border-y border-line">
			{#each data.overdue as session (session.id)}
				<li class="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
					<p class="min-w-0">
						<span class="font-semibold">{session.teamName}</span>, {shortDate(session.date, data.today)}
						pukul {session.startTime}
					</p>
					<a
						href="/latihan/{session.id}/absensi"
						aria-label="Isi absensi {session.teamName}, {shortDate(session.date, data.today)}"
						class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
					>
						Isi absensi
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<section aria-labelledby="mingguan" class="mt-12" data-sveltekit-noscroll data-sveltekit-reset="false">
	<h2 id="mingguan" class="text-2xl">Jadwal mingguan</h2>
	<p class="mt-1 text-lg" aria-live="polite">{isThisWeek ? 'Minggu ini, ' : ''}{weekRange(data.start)}</p>
	<nav aria-label="Pilih minggu" class="mt-4 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
		<a class={outlined} href="/latihan?minggu={addDays(data.start, -7)}">Minggu sebelumnya</a>
		<a class={outlined} href="/latihan?minggu={addDays(data.start, 7)}">Minggu berikutnya</a>
		{#if !isThisWeek}
			<a
				class="col-span-2 inline-flex min-h-11 items-center justify-self-start px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
				href="/latihan"
			>
				Kembali ke minggu ini
			</a>
		{/if}
	</nav>
	<div class="mt-6">
		<ScheduleList sessions={data.week} {dates} today={data.today} now={data.now} base="/latihan" />
	</div>
</section>
