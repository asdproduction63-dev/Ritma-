<script lang="ts">
	import { tick, untrack } from 'svelte';
	import FormField from '#lib/components/FormField.svelte';
	import type { Errors } from '#lib/account-form.ts';
	import {
		emptyGuardian,
		MAX_GUARDIANS,
		relations,
		type GuardianValues
	} from '#lib/member-form.ts';

	let { initial, errors }: { initial: GuardianValues[]; errors: Errors[] } = $props();

	let nextKey = 0;
	const withKey = (row: GuardianValues) => ({ ...row, key: nextKey++, removed: false });
	// Satu baris kosong selalu tersedia, juga saat JavaScript tidak aktif.
	let rows = $state(untrack(() => (initial.length > 0 ? initial : [emptyGuardian()]).map(withKey)));
	/** Pesan mengikuti barisnya, bukan nomor urutnya, supaya tidak pindah saat baris lain dihapus. */
	let rowErrors = $state<Record<number, Errors>>({});
	$effect(() => {
		const latest = errors;
		untrack(() => {
			rowErrors = Object.fromEntries(rows.map((row, i) => [row.key, latest[i] ?? {}]));
		});
	});

	const errorsFor = (key: number, i: number) => rowErrors[key] ?? errors[i] ?? {};

	const visible = $derived(rows.filter((r) => !r.removed));
	let section: HTMLFieldSetElement;

	async function add() {
		rows.push(withKey(emptyGuardian()));
		await tick();
		section.querySelector<HTMLElement>('div:last-of-type input[type="text"]')?.focus();
	}

	/** Wali yang sudah tersimpan dikirim sebagai baris kosong, artinya hapus. */
	async function remove(key: number) {
		const row = rows.find((r) => r.key === key);
		if (row?.id) Object.assign(row, emptyGuardian(), { id: row.id, removed: true });
		else rows = rows.filter((r) => r.key !== key);
		await tick();
		section.querySelector<HTMLElement>('[data-add]')?.focus();
	}
</script>

<fieldset bind:this={section} class="mt-10">
	<legend class="text-2xl font-bold tracking-tight italic">Orang tua atau wali</legend>
	<p class="mt-2">Boleh dikosongkan dan diisi nanti.</p>

	{#each rows as row, i (row.key)}
		{@render guardian(row, i)}
	{/each}

	{#if visible.length < MAX_GUARDIANS}
		<button
			type="button"
			data-add
			onclick={add}
			class="mt-6 min-h-11 rounded-base border-2 border-pine px-4 font-semibold hover:bg-mint active:bg-line"
		>
			{visible.length === 0 ? 'Tambah orang tua atau wali' : 'Tambah wali lain'}
		</button>
	{/if}
</fieldset>

{#snippet guardian(row: (typeof rows)[number], i: number)}
	<input type="hidden" name="wali-id" value={row.id} />
	{#if row.removed}
		<input type="hidden" name="wali-name" value="" />
		<input type="hidden" name="wali-relation" value="" />
		<input type="hidden" name="wali-phone" value="" />
		<input type="hidden" name="wali-email" value="" />
	{:else}
		<div class="mt-6 grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
			<FormField name="wali-name" id="wali-name-{row.key}" label="Nama" error={errorsFor(row.key, i).name}>
				{#snippet children(control)}
					<input {...control} type="text" autocomplete="off" bind:value={row.name} />
				{/snippet}
			</FormField>
			<FormField
				name="wali-relation"
				id="wali-relation-{row.key}"
				label="Hubungan"
				error={errorsFor(row.key, i).relation}
			>
				{#snippet children(control)}
					<select {...control} bind:value={row.relation}>
						<option value="">Pilih</option>
						{#each relations as r (r.value)}<option value={r.value}>{r.label}</option>{/each}
					</select>
				{/snippet}
			</FormField>
			<FormField
				name="wali-phone"
				id="wali-phone-{row.key}"
				label="Nomor HP"
				optional
				error={errorsFor(row.key, i).phone}
			>
				{#snippet children(control)}
					<input {...control} type="tel" autocomplete="off" bind:value={row.phone} />
				{/snippet}
			</FormField>
			<FormField
				name="wali-email"
				id="wali-email-{row.key}"
				label="Email"
				optional
				error={errorsFor(row.key, i).email}
			>
				{#snippet children(control)}
					<input {...control} type="email" autocomplete="off" bind:value={row.email} />
				{/snippet}
			</FormField>
			<button
				type="button"
				onclick={() => remove(row.key)}
				aria-label="Hapus {row.name || 'wali ini'}"
				class="-ml-2 min-h-11 justify-self-start px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
			>
				Hapus wali ini
			</button>
		</div>
	{/if}
{/snippet}
