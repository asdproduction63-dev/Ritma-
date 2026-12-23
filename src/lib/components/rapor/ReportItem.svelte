<script lang="ts">
	import { MAX_SCORE, scoreLabel, type ReportRow } from '#lib/report.ts';

	let { row, href }: { row: ReportRow; href: string } = $props();
</script>

<li>
	<a
		{href}
		class="group flex min-h-16 items-center justify-between gap-x-6 py-3 hover:bg-mint active:bg-line"
	>
		<span class="min-w-0 wrap-anywhere">
			<span class="block text-lg font-semibold underline underline-offset-4 group-hover:decoration-4">
				{row.name}
			</span>
			<span class="block text-moss">{row.teamName ?? 'Belum ada kelompok'}</span>
		</span>
		{#if row.report}
			<span class="shrink-0 text-right">
				<span class="block font-semibold">{row.report.level ?? 'Level belum dipilih'}</span>
				<span class="block text-moss tabular-nums">
					Rata-rata {scoreLabel(row.report.average)} dari {MAX_SCORE}
				</span>
			</span>
		{:else}
			<span class="shrink-0 font-semibold">Isi rapor</span>
		{/if}
	</a>
</li>
