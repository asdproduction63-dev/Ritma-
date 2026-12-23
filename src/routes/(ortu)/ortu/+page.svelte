<script lang="ts">
	import ChildSummary from '#lib/components/ortu/ChildSummary.svelte';
	import { longDate } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Anak saya | Ritma</title></svelte:head>

<h1 class="text-4xl sm:text-5xl">Anak saya</h1>
<p class="mt-2 text-lg">{longDate(data.today)}</p>
{#if data.usesSampleData}
	<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
{/if}

<div class="mt-8 grid max-w-2xl gap-14">
	{#each data.children as child (child.id)}
		<ChildSummary {child} today={data.today} />
	{/each}
</div>
