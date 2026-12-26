<script lang="ts">
	import { archiveHref, byMonth, type ArchivedReport } from '#lib/archive.ts';
	import ArchivePage from '#lib/components/riwayat/ArchivePage.svelte';
	import MonthGroup from '#lib/components/riwayat/MonthGroup.svelte';
	import { MAX_SCORE, scoreLabel } from '#lib/report.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const childCount = (reports: ArchivedReport[]) => new Set(reports.map((r) => r.athleteId)).size;
	const average = (reports: ArchivedReport[]) =>
		scoreLabel(reports.reduce((sum, r) => sum + r.average, 0) / reports.length);
</script>

<ArchivePage
	title="Riwayat rapor"
	base="/riwayat/rapor"
	{...data}
	emptyText="Belum ada rapor yang tersimpan untuk pilihan ini."
	start={{
		text: 'Rapor yang sudah diisi tersimpan di sini per bulan. Klub ini belum punya rapor.',
		href: '/rapor',
		label: 'Isi rapor anak'
	}}
>
	{#snippet children(reports)}
		<p class="rounded-base bg-pine px-4 py-5 text-lg text-mint sm:max-w-md sm:px-6">
			<strong class="text-4xl font-bold tabular-nums">{reports.length}</strong>
			rapor untuk {childCount(reports)} anak
		</p>
		<h2 class="mt-10 text-2xl">Tiap bulan</h2>
		<ul class="mt-3 divide-y divide-line border-y border-line">
			{#each byMonth(reports, (r) => r.period) as group, i (group.month)}
				<MonthGroup
					label={group.label}
					detail="{group.items.length} rapor, rata-rata {average(group.items)} dari {MAX_SCORE}"
					open={i === 0}
				>
					{#each group.items as report (report.id)}
						<li class="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
							<div class="min-w-0 wrap-anywhere">
								<a
									href={archiveHref(`/riwayat/rapor/${report.athleteId}/${report.period}`, data.query)}
									class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
								>
									{report.athleteName}
								</a>
								{#if report.teamName}<p class="text-moss">{report.teamName}</p>{/if}
							</div>
							<p class="tabular-nums">
								{report.level}, rata-rata <strong>{scoreLabel(report.average)}</strong>
							</p>
						</li>
					{/each}
				</MonthGroup>
			{/each}
		</ul>
	{/snippet}
</ArchivePage>
