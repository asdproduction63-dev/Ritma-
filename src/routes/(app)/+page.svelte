<script lang="ts">
	import LoadError from '#lib/components/LoadError.svelte';
	import ActiveAthletes from '#lib/components/ringkasan/ActiveAthletes.svelte';
	import SetupGuide from '#lib/components/ringkasan/SetupGuide.svelte';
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

<h1 class="text-4xl sm:text-5xl">Ringkasan klub</h1>
<p class="mt-2 text-lg">{longDate(data.today)}</p>
{#if data.usesSampleData}
	<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
{/if}

{#if data.setup.teams === 0 || data.setup.athletes === 0}
	<SetupGuide setup={data.setup} />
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
		<LoadError title="Ringkasan gagal dimuat" retryHref="/" retryLabel="Muat ulang ringkasan" />
	{/await}
</div>
