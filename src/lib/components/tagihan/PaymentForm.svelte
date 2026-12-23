<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import FormField from '#lib/components/FormField.svelte';
	import { rupiah } from '#lib/format.ts';
	import { parseRupiah } from '#lib/invoice-form.ts';
	import {
		paymentFields,
		paymentMethods,
		proofTypes,
		readProof,
		validatePayment,
		type PaymentErrors,
		type PaymentValues
	} from '#lib/payment-form.ts';

	interface Props {
		remaining: number;
		today: string;
		/** Isian dan kesalahan dari server, misalnya saat JavaScript tidak aktif. */
		rejected?: { values: PaymentValues; errors: PaymentErrors } | null;
		onsaved: () => void;
	}

	let { remaining, today, rejected, onsaved }: Props = $props();

	const plain = (value: number) => rupiah(value).slice(2);

	let values = $state<PaymentValues>(
		untrack(
			() => rejected?.values ?? { amount: plain(remaining), paidAt: today, method: '', note: '' }
		)
	);
	let errors = $state<PaymentErrors>(untrack(() => rejected?.errors ?? {}));
	let attempted = $state(untrack(() => Boolean(rejected)));
	let saving = $state(false);
	let saveError = $state('');
	let form: HTMLFormElement;

	const errorCount = $derived(Object.keys(errors).length);
	const amount = $derived(parseRupiah(values.amount) ?? 0);
	const left = $derived(remaining - amount);

	const check = () =>
		validatePayment(values, readProof(new FormData(form)), { remaining, today }).errors ?? {};

	function recheck() {
		if (attempted) errors = check();
	}

	function tidyAmount() {
		const value = parseRupiah(values.amount);
		if (value !== null) values.amount = plain(value);
	}

	async function focusFirstError() {
		await tick();
		const first = paymentFields.find((name) => errors[name]);
		if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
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
				saveError =
					'Pembayaran belum tersimpan. Periksa koneksi internet, lalu tekan Simpan lagi.';
			} else if (result.type === 'failure') {
				errors = result.data?.errors ?? {};
				await focusFirstError();
			} else {
				await update({ reset: false });
				if (result.type === 'success') onsaved();
			}
			saving = false;
		};
	};
</script>

<form
	bind:this={form}
	method="post"
	enctype="multipart/form-data"
	novalidate
	class="mt-4 max-w-2xl"
	oninput={recheck}
	onchange={recheck}
	{@attach enhance(submit)}
>
	<div class="grid gap-6 sm:grid-cols-2">
		<div>
			<FormField name="amount" label="Nominal dibayar (Rp)" error={errors.amount}>
				{#snippet children(control)}
					<input
						{...control}
						type="text"
						inputmode="numeric"
						autocomplete="off"
						required
						bind:value={values.amount}
						onblur={tidyAmount}
					/>
				{/snippet}
			</FormField>
			{#if !errors.amount && amount > 0 && left >= 0}
				<p class="mt-1 text-moss">
					{left === 0 ? 'Tagihan akan lunas.' : `Sisa setelah ini ${rupiah(left)}.`}
				</p>
			{/if}
		</div>
		<FormField name="paidAt" label="Tanggal bayar" error={errors.paidAt}>
			{#snippet children(control)}
				<input {...control} type="date" required max={today} bind:value={values.paidAt} />
			{/snippet}
		</FormField>
		<fieldset
			class="sm:col-span-2"
			aria-describedby={errors.method ? 'method-galat' : undefined}
		>
			<legend class="font-semibold">Cara bayar</legend>
			<div class="mt-1 flex flex-wrap gap-3">
				{#each paymentMethods as method (method.id)}
					<label
						class={[
							'flex min-h-11 cursor-pointer items-center gap-3 rounded-base border-2 bg-white px-4 hover:bg-mint has-checked:bg-mint',
							errors.method ? 'border-late' : 'border-pine'
						]}
					>
						<input
							type="radio"
							name="method"
							value={method.id}
							required
							bind:group={values.method}
							class="size-5 cursor-pointer accent-pine"
						/>
						<span class="font-semibold">{method.label}</span>
					</label>
				{/each}
			</div>
			{#if errors.method}
				<p id="method-galat" class="mt-1 font-semibold text-late">{errors.method}</p>
			{/if}
		</fieldset>
		<div class="sm:col-span-2">
			<FormField name="proof" label="Foto atau PDF bukti, paling besar 5 MB" optional error={errors.proof}>
				{#snippet children(control)}
					<input
						{...control}
						type="file"
						accept={proofTypes.join(',')}
						class="{control.class} cursor-pointer file:mr-4 file:cursor-pointer file:border-0 file:bg-transparent file:font-semibold file:underline"
					/>
				{/snippet}
			</FormField>
		</div>
		<div class="sm:col-span-2">
			<FormField name="note" label="Catatan" optional error={errors.note}>
				{#snippet children(control)}
					<textarea {...control} rows="3" maxlength="500" bind:value={values.note}></textarea>
				{/snippet}
			</FormField>
		</div>
	</div>

	<div role="alert" class="mt-6 font-semibold text-late empty:hidden">
		{#if errorCount > 0}<p>Ada {errorCount} isian yang perlu diperbaiki.</p>{/if}
		{#if saveError}<p>{saveError}</p>{/if}
	</div>

	<button
		type="submit"
		disabled={saving}
		class="mt-6 min-h-11 rounded-base bg-pine px-6 font-semibold text-mint hover:bg-moss active:bg-pine disabled:cursor-not-allowed disabled:bg-moss"
	>
		{saving ? 'Menyimpan...' : 'Simpan pembayaran'}
	</button>
</form>
