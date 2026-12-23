<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import FormField from '#lib/components/FormField.svelte';
	import { monthYear, rupiah } from '#lib/format.ts';
	import {
		billableFor,
		buildInvoices,
		parseRupiah,
		type BillableAthlete,
		type InvoiceDraft,
		type InvoiceDraftErrors
	} from '#lib/invoice-form.ts';

	interface Props {
		teams: { id: string; name: string }[];
		athletes: BillableAthlete[];
		billed: Record<string, string[]>;
		periods: string[];
		initialPeriod: string;
		initialTeamId: string;
		/** Isian dan kesalahan dari server, misalnya saat JavaScript tidak aktif. */
		rejected?: { draft: InvoiceDraft; errors: InvoiceDraftErrors } | null;
	}

	let { teams, athletes, billed, periods, initialPeriod, initialTeamId, rejected }: Props =
		$props();

	const DUE_DAY = '10';
	const noErrors: InvoiceDraftErrors = { amounts: {} };

	let period = $state(untrack(() => rejected?.draft.period ?? initialPeriod));
	let teamId = $state(untrack(() => rejected?.draft.teamId ?? initialTeamId));
	let defaultAmount = $state(untrack(() => rejected?.draft.defaultAmount ?? ''));
	let dueDate = $state(untrack(() => rejected?.draft.dueDate ?? `${initialPeriod}-${DUE_DAY}`));
	let amounts = $state<Record<string, string>>(untrack(() => rejected?.draft.amounts ?? {}));
	/** Yang disimpan adalah anak yang dilepas, supaya pilihan bertahan saat ganti kelompok atau bulan. */
	let unticked = $state<Record<string, boolean>>(
		untrack(() =>
			rejected
				? Object.fromEntries(
						athletes.filter((a) => !rejected.draft.selected.includes(a.id)).map((a) => [a.id, true])
					)
				: {}
		)
	);
	let errors = $state<InvoiceDraftErrors>(untrack(() => rejected?.errors ?? noErrors));
	let attempted = $state(untrack(() => Boolean(rejected)));
	let saving = $state(false);
	let saveError = $state('');
	let form: HTMLFormElement;

	const lists = $derived(billableFor(athletes, billed[period] ?? [], teamId));
	const chosen = $derived(lists.open.filter((a) => !unticked[a.id]));
	const amountFor = (id: string) => parseRupiah(amounts[id]?.trim() || defaultAmount) ?? 0;
	const total = $derived(chosen.reduce((sum, a) => sum + amountFor(a.id), 0));
	const allTicked = $derived(chosen.length === lists.open.length);
	const errorCount = $derived(
		[errors.period, errors.defaultAmount, errors.dueDate, errors.selected].filter(Boolean).length +
			Object.keys(errors.amounts).length
	);

	const periodLabel = (value: string) => {
		const [year, month] = value.split('-').map(Number);
		return monthYear(month, year);
	};
	const tidy = (text: string) => {
		const value = parseRupiah(text);
		return value === null ? text : rupiah(value).slice(2);
	};

	const check = () =>
		buildInvoices(
			{ period, teamId, defaultAmount, dueDate, amounts, selected: chosen.map((a) => a.id) },
			lists.open
		).errors ?? noErrors;

	async function recheck() {
		await tick();
		if (attempted) errors = check();
	}

	function changePeriod() {
		// Tanggal bawaan ikut bulan yang dipilih. Tanggal yang sudah diubah sendiri dibiarkan.
		if (periods.some((p) => dueDate === `${p}-${DUE_DAY}`)) dueDate = `${period}-${DUE_DAY}`;
	}

	function toggleAll() {
		const next = allTicked;
		for (const { id } of lists.open) unticked[id] = next;
		void recheck();
	}

	async function focusFirstError() {
		await tick();
		form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
	}

	const submit: SubmitFunction = ({ cancel }) => {
		attempted = true;
		saveError = '';
		errors = check();
		if (errorCount > 0) {
			cancel();
			void focusFirstError();
			return;
		}
		saving = true;
		return async ({ result, update }) => {
			if (result.type === 'error') {
				saveError = 'Tagihan belum tersimpan. Periksa koneksi internet, lalu coba lagi.';
			} else if (result.type === 'failure') {
				errors = result.data?.errors ?? noErrors;
				await focusFirstError();
			} else {
				await update({ reset: false });
			}
			saving = false;
		};
	};
</script>

<form
	bind:this={form}
	method="post"
	novalidate
	oninput={recheck}
	onchange={recheck}
	{@attach enhance(submit)}
>
	<div class="grid max-w-3xl gap-6 sm:grid-cols-2">
		<FormField name="period" label="Bulan tagihan" error={errors.period}>
			{#snippet children(control)}
				<select {...control} bind:value={period} onchange={changePeriod}>
					{#each periods as value (value)}<option {value}>{periodLabel(value)}</option>{/each}
				</select>
			{/snippet}
		</FormField>
		<FormField name="teamId" label="Kelompok">
			{#snippet children(control)}
				<select {...control} bind:value={teamId}>
					<option value="">Semua anak aktif</option>
					{#each teams as team (team.id)}<option value={team.id}>{team.name}</option>{/each}
				</select>
			{/snippet}
		</FormField>
		<FormField name="defaultAmount" label="Nominal per anak (Rp)" error={errors.defaultAmount}>
			{#snippet children(control)}
				<input
					{...control}
					type="text"
					inputmode="numeric"
					autocomplete="off"
					bind:value={defaultAmount}
					onblur={() => (defaultAmount = tidy(defaultAmount))}
				/>
			{/snippet}
		</FormField>
		<FormField name="dueDate" label="Jatuh tempo" error={errors.dueDate}>
			{#snippet children(control)}
				<input {...control} type="date" bind:value={dueDate} />
			{/snippet}
		</FormField>
	</div>

	<h2 class="mt-10 text-2xl">Tinjau daftar anak</h2>
	{#if lists.open.length === 0}
		<p class="mt-3 max-w-prose text-lg">
			{lists.skipped.length > 0
				? `Semua anak di pilihan ini sudah punya tagihan ${periodLabel(period)}. Pilih bulan atau kelompok lain.`
				: 'Belum ada anak aktif di kelompok ini.'}
		</p>
	{:else}
		<p class="mt-1 max-w-prose">
			Hapus centang anak yang tidak ditagih. Isi kolom nominal hanya bila berbeda dari nominal umum.
		</p>
		{#if lists.skipped.length > 0}
			<p class="mt-1 text-moss">
				{lists.skipped.length} anak dilewati karena sudah punya tagihan {periodLabel(period)}.
			</p>
		{/if}
		{#if errors.selected}
			<p class="mt-2 font-semibold text-late">{errors.selected}</p>
		{/if}
		<button
			type="button"
			onclick={toggleAll}
			class="mt-3 min-h-11 rounded-base border-2 border-pine px-4 font-semibold hover:bg-mint active:bg-line"
		>
			{allTicked ? 'Hapus semua centang' : 'Centang semua'}
		</button>
		<ul class="mt-4 divide-y divide-line border-y border-line">
			{#each lists.open as athlete (athlete.id)}
				<li class="grid gap-x-6 gap-y-1 py-2 sm:grid-cols-[1fr_12rem] sm:items-center">
					<label class="flex min-h-11 items-center gap-3">
						<input
							type="checkbox"
							name="anak"
							value={athlete.id}
							checked={!unticked[athlete.id]}
							aria-invalid={errors.selected ? 'true' : undefined}
							onchange={(e) => (unticked[athlete.id] = !e.currentTarget.checked)}
							class="size-6 shrink-0 cursor-pointer accent-pine"
						/>
						<span>
							<span class="font-semibold">{athlete.name}</span>
							{#if athlete.teamName}<span class="block text-moss">{athlete.teamName}</span>{/if}
						</span>
					</label>
					<div class="pl-9 sm:pl-0">
						<input
							type="text"
							inputmode="numeric"
							autocomplete="off"
							name="nominal-{athlete.id}"
							aria-label="Nominal khusus untuk {athlete.name}"
							aria-invalid={errors.amounts[athlete.id] ? 'true' : undefined}
							aria-describedby={errors.amounts[athlete.id] ? `galat-${athlete.id}` : undefined}
							disabled={unticked[athlete.id]}
							placeholder={defaultAmount}
							bind:value={() => amounts[athlete.id] ?? '', (v) => (amounts[athlete.id] = v)}
							onblur={() => (amounts[athlete.id] = tidy(amounts[athlete.id] ?? ''))}
							class={[
								'min-h-11 w-full rounded-base border-2 bg-white px-3 tabular-nums placeholder:text-moss disabled:cursor-not-allowed disabled:border-line disabled:bg-paper sm:text-right',
								errors.amounts[athlete.id] ? 'border-late' : 'border-pine'
							]}
						/>
						{#if errors.amounts[athlete.id]}
							<p id="galat-{athlete.id}" class="mt-1 font-semibold text-late">
								{errors.amounts[athlete.id]}
							</p>
						{/if}
					</div>
				</li>
			{/each}
		</ul>

		<div
			class="sticky bottom-0 -mx-4 flex items-center justify-between gap-x-4 border-t-2 border-pine bg-paper px-4 py-3 sm:mx-0 sm:px-0"
		>
			<div aria-live="polite" class="min-w-0">
				{#if saveError}
					<p class="font-semibold text-late">{saveError}</p>
				{:else if errorCount > 0}
					<p class="font-semibold text-late">Ada {errorCount} isian yang perlu diperbaiki.</p>
				{/if}
				<p>
					{chosen.length} anak{#if total > 0}, <strong>{rupiah(total)}</strong>{/if}
				</p>
			</div>
			<button
				type="submit"
				disabled={saving}
				class="min-h-12 shrink-0 rounded-base bg-pine px-4 font-semibold text-mint hover:bg-moss active:bg-pine disabled:cursor-not-allowed disabled:bg-moss sm:px-6"
			>
				{saving ? 'Menyimpan...' : 'Buat tagihan'}
			</button>
		</div>
	{/if}
</form>
