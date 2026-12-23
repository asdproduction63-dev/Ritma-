<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import FormField from '#lib/components/FormField.svelte';
	import type { Errors, Values } from '#lib/account-form.ts';

	interface Field {
		name: string;
		label: string;
		type?: 'text' | 'email' | 'password' | 'area';
		autocomplete?: 'name' | 'email' | 'current-password' | 'new-password' | 'off';
		optional?: boolean;
		hint?: string;
	}
	interface Props {
		fields: Field[];
		submitLabel: string;
		action?: string;
		values?: Values;
		errors?: Errors;
		message?: string;
		children?: Snippet;
	}

	let { fields, submitLabel, action, values = {}, errors = {}, message, children }: Props = $props();

	let sending = $state(false);
	let offline = $state(false);
	let showPassword = $state(false);
	let form: HTMLFormElement;

	const submit: SubmitFunction = () => {
		sending = true;
		offline = false;
		return async ({ result, update }) => {
			if (result.type === 'error') offline = true;
			else await update({ reset: false });
			sending = false;
			await tick();
			form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
		};
	};
</script>

<form bind:this={form} method="post" {action} novalidate class="mt-8 grid gap-6" {@attach enhance(submit)}>
	{#each fields as field (field.name)}
		<div>
			<FormField
				name={field.name}
				label={field.label}
				optional={field.optional}
				error={errors[field.name]}
			>
				{#snippet children(control)}
					{#if field.type === 'area'}
						<textarea {...control} rows="3">{values[field.name] ?? ''}</textarea>
					{:else}
						<input
							{...control}
							type={field.type === 'password' && showPassword ? 'text' : (field.type ?? 'text')}
							autocomplete={field.autocomplete ?? 'off'}
							autocapitalize={field.type ? 'none' : undefined}
							required={!field.optional}
							value={values[field.name] ?? ''}
						/>
					{/if}
				{/snippet}
			</FormField>
			{#if field.hint && !errors[field.name]}<p class="mt-1 text-moss">{field.hint}</p>{/if}
			{#if field.type === 'password'}
				<label class="mt-1 inline-flex min-h-11 cursor-pointer items-center gap-3">
					<input type="checkbox" bind:checked={showPassword} class="size-5 cursor-pointer accent-pine" />
					Tampilkan kata sandi
				</label>
			{/if}
		</div>
	{/each}

	<div role="alert" class="font-semibold text-late empty:hidden">
		{#if offline}
			<p>Belum terkirim. Periksa koneksi internet, lalu coba lagi.</p>
		{:else if message}
			<p>{message}</p>
		{/if}
	</div>

	{@render children?.()}

	<button
		disabled={sending}
		class="min-h-12 rounded-base bg-pine px-6 font-semibold text-mint hover:bg-moss active:bg-pine disabled:cursor-not-allowed disabled:bg-moss"
	>
		{sending ? 'Memproses...' : submitLabel}
	</button>
</form>
