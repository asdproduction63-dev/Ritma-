<script lang="ts">
	import { page } from '$app/state';
	import { archiveBackHref } from '#lib/archive.ts';
	import { aspects, MAX_SCORE, periodLabel, scoreLabel, scoreScale } from '#lib/report.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const report = $derived(data.report);
	const backHref = $derived(
		archiveBackHref('/riwayat/rapor', page.url.searchParams, Number(report.period.slice(0, 4)))
	);
	const scored = $derived(aspects.map((a) => ({ ...a, score: report.scores[a.id] })));
	const meaning = (score: number) => scoreScale.find((s) => s.value === score)?.label;
	const link =
		'-ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line';
</script>

<svelte:head><title>Rapor {report.name}, {periodLabel(report.period)} | Ritma</title></svelte:head>

<a href={backHref} class={link}>Kembali ke riwayat rapor</a>
<h1 class="mt-2 text-3xl wrap-anywhere sm:text-5xl">Rapor {report.name}</h1>
<p class="mt-2 text-lg">
	{periodLabel(report.period)}, {report.coachName ? `dinilai oleh ${report.coachName}` : 'nama pelatih penilai tidak tercatat'}
</p>

<div class="mt-6 max-w-2xl">
	<dl class="grid grid-cols-2 gap-x-6 rounded-base bg-pine px-4 py-5 text-mint sm:px-6">
		<div class="flex min-w-0 flex-col-reverse justify-end">
			<dt>Level</dt>
			<dd class="text-3xl font-bold wrap-anywhere">{report.level ?? 'Belum dipilih'}</dd>
		</div>
		<div class="flex flex-col-reverse justify-end">
			<dt>Rata-rata dari {MAX_SCORE}</dt>
			<dd class="text-3xl font-bold tabular-nums">{scoreLabel(report.average)}</dd>
		</div>
	</dl>

	<h2 class="mt-10 text-2xl">Nilai</h2>
	<dl class="mt-3 divide-y divide-line border-y border-line">
		{#each scored as { score, ...aspect } (aspect.id)}
			<div class="py-3">
				<div class="flex flex-wrap justify-between gap-x-4">
					<dt class="font-semibold">{aspect.label}</dt>
					<dd class="tabular-nums">
						{#if score}<strong>{score}</strong>, {meaning(score)?.toLowerCase()}{:else}Tidak dinilai{/if}
					</dd>
				</div>
				<div class="mt-2 h-2 -skew-x-12 bg-line" aria-hidden="true">
					<div class="h-full bg-moss" style:width="{((score ?? 0) / MAX_SCORE) * 100}%"></div>
				</div>
			</div>
		{/each}
	</dl>

	<h2 class="mt-10 text-2xl">Catatan pelatih</h2>
	<p class="mt-2 wrap-anywhere whitespace-pre-line">{report.note || 'Tidak ada catatan.'}</p>

	<div class="mt-6 flex flex-wrap gap-x-6">
		<a href={data.historyHref} class={link}>Lihat semua rapor anak ini</a>
		{#if data.editHref}<a href={data.editHref} class={link}>Ubah rapor</a>{/if}
	</div>
</div>
