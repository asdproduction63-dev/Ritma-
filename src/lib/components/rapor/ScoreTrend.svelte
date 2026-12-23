<script lang="ts">
	import { MAX_SCORE, periodLabel, scoreLabel, type PastReport } from '#lib/report.ts';

	let { reports }: { reports: PastReport[] } = $props();

	const SHOWN = 6;
	const shown = $derived(reports.slice(0, SHOWN).toReversed());
	const short = (period: string) => {
		const [month, year] = periodLabel(period).split(' ');
		return `${month.slice(0, 3)} ${year.slice(2)}`;
	};
</script>

<figure class="mb-10">
	<figcaption>
		<h2 class="text-2xl">Apakah nilainya naik?</h2>
		<p class="mt-1">Rata-rata {shown.length} rapor terakhir, dari 1 sampai {MAX_SCORE}.</p>
	</figcaption>
	<ol class="mt-4 flex gap-3 sm:gap-5">
		{#each shown as report, i (report.period)}
			<li class="flex max-w-20 min-w-0 flex-1 flex-col text-center">
				<span class="flex h-40 flex-col justify-end border-b-2 border-pine">
					<span class="font-semibold tabular-nums">{scoreLabel(report.average)}</span>
					<span
						class={['mx-auto mt-1 block w-6 -skew-x-12', i === shown.length - 1 ? 'bg-pine' : 'bg-moss']}
						style:height="{(report.average / MAX_SCORE) * 80}%"
						aria-hidden="true"
					></span>
				</span>
				<span class="mt-1 text-base text-moss">{short(report.period)}</span>
			</li>
		{/each}
	</ol>
</figure>
