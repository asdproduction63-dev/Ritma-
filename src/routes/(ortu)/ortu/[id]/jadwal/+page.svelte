<script lang="ts">
	import AttendanceHistory from '#lib/components/ortu/AttendanceHistory.svelte';
	import UpcomingSessions from '#lib/components/ortu/UpcomingSessions.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Jadwal {data.name} | Ritma</title></svelte:head>

<h1 class="text-3xl wrap-anywhere sm:text-5xl">Jadwal {data.name}</h1>
{#if data.usesSampleData}
	<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
{/if}

<div class="mt-8 grid max-w-2xl gap-12">
	<UpcomingSessions sessions={data.upcoming} today={data.today} />
	<AttendanceHistory sessions={data.attended} today={data.today} />
</div>
