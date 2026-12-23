<script lang="ts">
	import {
		aspects,
		MAX_SCORE,
		periodLabel,
		reportHref,
		reportPeriods,
		scoreLabel,
		scoreScale,
		type ReportHistory
	} from '#lib/report.ts';
	import ScoreTrend from './ScoreTrend.svelte';

	interface Props {
		data: ReportHistory & { today: string; usesSampleData: boolean };
		/** Alamat daftar rapor. Tidak dipakai pada mode baca. */
		base?: string;
		/** Untuk orang tua. Tautan kembalinya ada di tata letak portal. */
		readOnly?: boolean;
	}
	let { data, base = '', readOnly = false }: Props = $props();

	const athlete = $derived(data.athlete);
	const title = $derived(`${readOnly ? 'Rapor' : 'Riwayat rapor'} ${athlete.name}`);
	const editable = $derived(athlete.isActive && !readOnly ? reportPeriods(data.today) : []);
	const formHref = (period: string) =>
		reportHref(`${base}/${athlete.id}`, { period, teamId: null }, data.today);
	const meaning = (score: number | undefined) => scoreScale.find((s) => s.value === score)?.label;
</script>

<svelte:head><title>{title} | Ritma</title></svelte:head>

{#if !readOnly}
	<a
		href={base}
		class="-ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
	>
		Kembali ke daftar rapor
	</a>
{/if}
<h1 class="mt-2 text-3xl wrap-anywhere sm:text-5xl">{title}</h1>
<p class="mt-2 text-lg">
	{athlete.teamName ?? 'Belum ada kelompok'}{athlete.isActive ? '' : ', nonaktif'}
</p>
{#if data.usesSampleData}
	<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
{/if}

<div class="mt-8 max-w-2xl">
	{#if data.reports.length === 0}
		<p class="text-lg">
			Belum ada rapor untuk anak ini. {readOnly
				? 'Rapor tampil di sini setelah pelatih mengisinya.'
				: 'Rapor yang sudah disimpan akan tampil di sini.'}
		</p>
		{#if editable.length > 0}
			<a
				href={formHref(editable[0])}
				class="mt-4 inline-flex min-h-11 items-center rounded-base bg-pine px-5 font-semibold text-mint hover:bg-moss active:bg-pine"
			>
				Isi rapor {periodLabel(editable[0])}
			</a>
		{/if}
	{:else}
		{#if data.reports.length > 1}<ScoreTrend reports={data.reports} />{/if}
		<h2 class="text-2xl">Rapor tiap bulan</h2>
		<ul class="mt-3 divide-y divide-line border-y border-line">
			{#each data.reports as report, i (report.period)}
				<li>
					<details open={i === 0}>
						<summary class="min-h-14 cursor-pointer py-3 hover:bg-mint active:bg-line">
							<span class="text-lg font-semibold">{periodLabel(report.period)}</span>
							<span class="block text-moss tabular-nums">
								{report.level ?? 'Level belum dipilih'}, rata-rata {scoreLabel(report.average)} dari {MAX_SCORE}
							</span>
						</summary>
						<dl class="grid gap-y-2 pt-2">
							{#each aspects as aspect (aspect.id)}
								<div class="flex flex-wrap justify-between gap-x-4">
									<dt>{aspect.label}</dt>
									<dd class="tabular-nums">
										{#if report.scores[aspect.id]}
											<strong>{report.scores[aspect.id]}</strong>, {meaning(
												report.scores[aspect.id]
											)?.toLowerCase()}
										{:else}
											Tidak dinilai
										{/if}
									</dd>
								</div>
							{/each}
						</dl>
						<p class="mt-4 font-semibold">Catatan pelatih</p>
						<p class="wrap-anywhere whitespace-pre-line">{report.note || 'Tidak ada catatan.'}</p>
						<div class="mt-2 mb-4">
							{#if editable.includes(report.period)}
								<a
									href={formHref(report.period)}
									aria-label="Ubah rapor {periodLabel(report.period)}"
									class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
								>
									Ubah rapor
								</a>
							{/if}
						</div>
					</details>
				</li>
			{/each}
		</ul>
	{/if}
</div>
