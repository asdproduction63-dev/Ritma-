<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import FormField from '#lib/components/FormField.svelte';
	import {
		aspects,
		averageScore,
		MAX_NOTE,
		MAX_SCORE,
		missingAspects,
		periodLabel,
		reportHref,
		scoreField,
		scoreLabel,
		scoreScale,
		type ReportQuery,
		type ReportSheet,
		type Scores
	} from '#lib/report.ts';
	import ScoreField from './ScoreField.svelte';

	interface Props {
		data: { today: string; query: ReportQuery; sheet: ReportSheet; usesSampleData: boolean };
		/** Isian yang ditolak server, misalnya saat JavaScript tidak aktif. */
		form: { scores: Scores; level: string | null; note: string } | null;
		base: string;
	}
	let { data, form, base }: Props = $props();

	const sheet = $derived(data.sheet);
	const backHref = $derived(reportHref(base, data.query, data.today));

	let scores = $state<Scores>(untrack(() => ({ ...(form?.scores ?? data.sheet.scores) })));
	let level = $state(untrack(() => (form ? form.level : data.sheet.level) ?? ''));
	let note = $state(untrack(() => form?.note ?? data.sheet.note));
	let showMissing = $state(untrack(() => form !== null));
	let saving = $state(false);
	let failed = $state(false);
	let element: HTMLFormElement;

	const missing = $derived(missingAspects(scores));
	const noteLength = $derived(note.trim().length);
	const noteTooLong = $derived(noteLength > MAX_NOTE);
	const complete = $derived(missing.length === 0 && level !== '' && !noteTooLong);
	const firstProblem = $derived(
		missing.length > 0 ? scoreField(missing[0]) : level === '' ? 'level' : 'note'
	);
	/** Level lama bisa berada di luar jenjang, misalnya setelah anak pindah kelompok. */
	const oldLevel = $derived(
		sheet.level !== null && !sheet.levels.includes(sheet.level) ? sheet.level : null
	);
	const average = $derived(averageScore(scores));

	const submit: SubmitFunction = ({ cancel }) => {
		failed = false;
		if (!complete) {
			cancel();
			showMissing = true;
			void tick().then(() =>
				element.querySelector<HTMLElement>(`[name="${firstProblem}"]`)?.focus()
			);
			return;
		}
		saving = true;
		return async ({ result, update }) => {
			if (result.type === 'redirect') await update({ reset: false });
			else failed = true;
			saving = false;
		};
	};
</script>

<svelte:head><title>Rapor {sheet.name} | Ritma</title></svelte:head>

<a
	href={backHref}
	class="-ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
>
	Kembali ke daftar rapor
</a>
<h1 class="mt-2 text-4xl wrap-anywhere sm:text-5xl">{sheet.name}</h1>
<p class="mt-2 text-lg">
	Rapor {periodLabel(data.query.period)}{sheet.teamName ? `, ${sheet.teamName}` : ''}
</p>
{#if data.usesSampleData}
	<p class="mt-1 text-moss">Halaman ini masih memakai data contoh.</p>
{/if}

<a
	href="{base}/{sheet.athleteId}/riwayat"
	class="mt-2 -ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
>
	Lihat riwayat rapor
</a>

<form bind:this={element} method="post" novalidate class="mt-6 max-w-2xl" {@attach enhance(submit)}>
	<input type="hidden" name="bulan" value={data.query.period} />
	<h2 class="text-2xl">Nilai tiap aspek</h2>
	<p class="mt-1">
		{scoreScale[0].value} berarti {scoreScale[0].label.toLowerCase()}, {MAX_SCORE} berarti {scoreScale[
			MAX_SCORE - 1
		].label.toLowerCase()}.
	</p>
	<div class="mt-3 divide-y divide-line border-y border-line">
		{#each aspects as aspect (aspect.id)}
			<ScoreField
				{aspect}
				value={scores[aspect.id]}
				missing={showMissing && missing.includes(aspect.id)}
				onpick={(score) => (scores = { ...scores, [aspect.id]: score })}
			/>
		{/each}
	</div>

	<h2 class="mt-10 text-2xl">Level sekarang</h2>
	<div class="mt-3 sm:max-w-xs">
		<FormField
			name="level"
			label="Level"
			error={showMissing && level === '' ? 'Pilih level anak saat ini.' : undefined}
		>
			{#snippet children(control)}
				<select {...control} required bind:value={level}>
					<option value="">Pilih level</option>
					{#each sheet.levels as name (name)}<option value={name}>{name}</option>{/each}
					{#if oldLevel}<option value={oldLevel}>{oldLevel} (jenjang lama)</option>{/if}
				</select>
			{/snippet}
		</FormField>
		{#if !sheet.filled && sheet.level}
			<p class="mt-1 text-moss">Terisi dari rapor terakhir. Ganti bila anak sudah naik level.</p>
		{/if}
	</div>

	<h2 class="mt-10 text-2xl">Catatan pelatih</h2>
	<div class="mt-3 mb-8">
		<FormField
			name="note"
			label="Catatan {periodLabel(data.query.period)}"
			optional
			error={noteTooLong ? `Kurangi ${noteLength - MAX_NOTE} huruf.` : undefined}
		>
			{#snippet children(control)}
				<textarea {...control} rows="5" class="{control.class} scroll-mb-32" bind:value={note}></textarea>
			{/snippet}
		</FormField>
		<p class="mt-1 text-moss">
			Tulis untuk dibaca orang tua: apa yang sudah baik dan apa yang perlu dilatih. {noteLength} dari {MAX_NOTE}
			huruf.
		</p>
	</div>

	<div
		class="sticky bottom-0 -mx-4 flex items-center justify-between gap-x-4 border-t-2 border-pine bg-paper px-4 py-3 sm:mx-0 sm:px-0"
	>
		<div aria-live="polite" class="min-w-0">
			<p class="font-semibold">
				{#if failed}
					<span class="text-late">Belum tersimpan. Periksa koneksi, lalu tekan Simpan lagi.</span>
				{:else if missing.length > 0}
					<span class={showMissing ? 'text-late' : ''}>{missing.length} aspek belum dinilai</span>
				{:else if level === ''}
					<span class={showMissing ? 'text-late' : ''}>Level belum dipilih</span>
				{:else if noteTooLong}
					<span class="text-late">Catatan terlalu panjang</span>
				{:else}
					Rapor siap disimpan
				{/if}
			</p>
			{#if average !== null}<p>Rata-rata {scoreLabel(average)} dari {MAX_SCORE}</p>{/if}
		</div>
		<button
			disabled={saving}
			class="min-h-12 shrink-0 rounded-base bg-pine px-4 font-semibold text-mint hover:bg-moss active:bg-pine disabled:cursor-not-allowed disabled:bg-moss sm:px-6"
		>
			{saving ? 'Menyimpan...' : 'Simpan rapor'}
		</button>
	</div>
</form>
