<script lang="ts">
	import type { DashboardSummary } from '#lib/dashboard.ts';

	let { teams }: { teams: DashboardSummary['activeTeams'] } = $props();
	const total = $derived(teams.reduce((sum, t) => sum + t.athleteCount, 0));
	const teamCount = $derived(teams.filter((t) => t.id !== null).length);
</script>

<section aria-labelledby="anak">
	<h2 id="anak" class="text-2xl">Anak aktif</h2>
	{#if total === 0}
		<p class="mt-3">Belum ada anak aktif. Jumlah per kelompok muncul setelah data anak ditambahkan.</p>
	{:else}
		<p class="mt-2 text-lg"><strong>{total} anak</strong>{teamCount > 0 ? ` di ${teamCount} kelompok` : ''}</p>
		<dl class="mt-4 divide-y divide-line border-y border-line">
			{#each teams as t (t.id)}
				<div class="flex justify-between gap-4 py-3">
					<dt>{t.name}</dt>
					<dd class="font-semibold tabular-nums">{t.athleteCount}</dd>
				</div>
			{/each}
		</dl>
	{/if}
</section>
