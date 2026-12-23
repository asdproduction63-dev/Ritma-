<script lang="ts">
	import logo from '#lib/assets/ritma-logo.svg';
	import ActiveAthletes from '#lib/components/ringkasan/ActiveAthletes.svelte';
	import RecentAttendance from '#lib/components/ringkasan/RecentAttendance.svelte';
	import TodayOverview from '#lib/components/ringkasan/TodayOverview.svelte';
	import TodaySessions from '#lib/components/ringkasan/TodaySessions.svelte';
	import UnpaidInvoices from '#lib/components/ringkasan/UnpaidInvoices.svelte';
	import { longDate } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const columns = 'grid gap-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-14';
</script>

<svelte:head>
	<title>Ringkasan klub | Ritma</title>
</svelte:head>

<header class="border-b border-line">
	<div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
		<img src={logo} alt="Ritma" width="108" height="35" />
		<p class="text-right font-semibold">{data.clubName}</p>
	</div>
</header>

<main class="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-8">
	<h1 class="text-4xl sm:text-5xl">Ringkasan klub</h1>
	<p class="mt-2 text-lg">{longDate(data.today)}</p>
	{#if data.usesSampleData}
		<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
	{/if}

	<div class="mt-8">
		{#await data.summary}
			<p role="status" class="text-lg">Memuat latihan, kehadiran, dan tagihan klub...</p>
			<div class="{columns} mt-6" aria-hidden="true">
				<div class="h-96 rounded-base bg-mint"></div>
				<div class="h-96 rounded-base bg-mint"></div>
			</div>
		{:then summary}
			<TodayOverview {summary} today={data.today} />
			<div class={columns}>
				<TodaySessions sessions={summary.todaySessions} />
				<RecentAttendance sessions={summary.recentAttendance} today={data.today} />
			</div>
			<div class="{columns} mt-14">
				<UnpaidInvoices invoices={summary.unpaidInvoices} today={data.today} />
				<ActiveAthletes teams={summary.activeTeams} />
			</div>
		{:catch}
			<div role="alert" class="max-w-prose">
				<h2 class="text-2xl text-late">Ringkasan gagal dimuat</h2>
				<p class="mt-2">Data klub tidak bisa diambil. Periksa koneksi internet, lalu muat lagi.</p>
				<a
					href="/"
					data-sveltekit-reload
					class="mt-4 inline-flex min-h-11 items-center rounded-base bg-pine px-5 font-semibold text-mint hover:bg-moss active:bg-pine"
				>
					Muat ulang ringkasan
				</a>
			</div>
		{/await}
	</div>
</main>
