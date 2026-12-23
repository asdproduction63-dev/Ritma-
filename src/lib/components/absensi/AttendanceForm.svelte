<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import {
		missingAthletes,
		statusField,
		summarizeAttendance,
		type AttendanceRecords,
		type AttendanceSheet
	} from '#lib/attendance.ts';
	import AthleteStatus from './AthleteStatus.svelte';

	interface Props {
		sheet: AttendanceSheet;
		/** Hasil kiriman terakhir dari server. */
		submitted?: { records: AttendanceRecords; missing: string[] } | null;
	}

	let { sheet, submitted }: Props = $props();

	let records = $state<AttendanceRecords>(
		untrack(() => ({ ...(submitted?.records ?? sheet.records) }))
	);
	let phase = $state<'idle' | 'saving' | 'saved' | 'failed'>(
		untrack(() => (submitted && submitted.missing.length === 0 ? 'saved' : 'idle'))
	);
	let showMissing = $state(untrack(() => (submitted?.missing.length ?? 0) > 0));
	/** Isian sebelum "Tandai semua hadir", supaya tanda izin atau sakit yang tertimpa bisa dikembalikan. */
	let beforeMarkAll = $state<AttendanceRecords | null>(null);
	let form: HTMLFormElement;

	const ids = $derived(sheet.athletes.map((a) => a.id));
	const missing = $derived(missingAthletes(records, ids));
	const summary = $derived(summarizeAttendance(records));

	function change(next: AttendanceRecords, undo: AttendanceRecords | null = null) {
		records = next;
		beforeMarkAll = undo;
		if (phase !== 'saving') phase = 'idle';
	}

	const markAllPresent = () =>
		change(Object.fromEntries(ids.map((id) => [id, 'hadir'])), { ...records });

	const submit: SubmitFunction = ({ cancel }) => {
		if (missing.length > 0) {
			cancel();
			showMissing = true;
			void tick().then(() =>
				form.querySelector<HTMLElement>(`[name="${statusField(missing[0])}"]`)?.focus()
			);
			return;
		}
		phase = 'saving';
		beforeMarkAll = null;
		return async ({ result, update }) => {
			if (result.type === 'success') await update({ reset: false });
			phase = result.type === 'success' ? 'saved' : 'failed';
		};
	};
</script>

<form bind:this={form} method="post" {@attach enhance(submit)}>
	<div class="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
		<button
			type="button"
			disabled={phase === 'saving'}
			onclick={markAllPresent}
			class="min-h-12 rounded-base border-2 border-pine px-5 font-semibold hover:bg-mint active:bg-line disabled:cursor-not-allowed disabled:border-line disabled:text-moss"
		>
			Tandai semua hadir
		</button>
		{#if beforeMarkAll}
			{@render undoButton(beforeMarkAll)}
		{/if}
	</div>

	<ul class="divide-y divide-line border-y border-line">
		{#each sheet.athletes as athlete (athlete.id)}
			<li>
				<AthleteStatus
					{athlete}
					value={records[athlete.id]}
					missing={showMissing && missing.includes(athlete.id)}
					onpick={(status) => change({ ...records, [athlete.id]: status })}
				/>
			</li>
		{/each}
	</ul>

	<div
		class="sticky bottom-0 -mx-4 flex items-center justify-between gap-x-4 border-t-2 border-pine bg-paper px-4 py-3 sm:mx-0 sm:px-0"
	>
		<div aria-live="polite" class="min-w-0">
			<p class="font-semibold">
				{#if phase === 'saved'}
					Absensi tersimpan
				{:else if phase === 'failed'}
					<span class="text-late">Belum tersimpan. Periksa koneksi, lalu tekan Simpan lagi.</span>
				{:else if missing.length > 0}
					<span class={showMissing ? 'text-late' : ''}>{missing.length} anak belum diisi</span>
				{:else}
					Semua anak sudah diisi
				{/if}
			</p>
			{#if summary}<p>{summary}</p>{/if}
		</div>
		<button
			type="submit"
			disabled={phase === 'saving'}
			class="min-h-12 shrink-0 rounded-base bg-pine px-4 sm:px-6 font-semibold text-mint hover:bg-moss active:bg-pine disabled:cursor-not-allowed disabled:bg-moss"
		>
			{phase === 'saving' ? 'Menyimpan...' : 'Simpan absensi'}
		</button>
	</div>
</form>

{#snippet undoButton(previous: AttendanceRecords)}
	<button
		type="button"
		onclick={() => change(previous)}
		class="min-h-12 px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
	>
		Urungkan
	</button>
{/snippet}
