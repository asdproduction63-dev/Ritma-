<script lang="ts">
	import FormField from '#lib/components/FormField.svelte';
	import type { Errors, Values } from '#lib/account-form.ts';
	import StatusField from './StatusField.svelte';

	interface Props {
		values: Values;
		errors: Errors;
		editing?: boolean;
	}
	let { values, errors, editing = false }: Props = $props();
</script>

<div class="grid gap-6 sm:grid-cols-2">
	<div class="sm:col-span-2">
		<FormField name="name" label="Nama pelatih" error={errors.name}>
			{#snippet children(control)}
				<input {...control} type="text" required autocomplete="off" value={values.name ?? ''} />
			{/snippet}
		</FormField>
	</div>
	<FormField name="phone" label="Nomor HP" optional error={errors.phone}>
		{#snippet children(control)}
			<input {...control} type="tel" autocomplete="off" value={values.phone ?? ''} />
		{/snippet}
	</FormField>
	<FormField name="email" label="Email" optional error={errors.email}>
		{#snippet children(control)}
			<input {...control} type="email" autocomplete="off" value={values.email ?? ''} />
		{/snippet}
	</FormField>
	<div class="sm:col-span-2">
		<FormField name="specialty" label="Keahlian" optional error={errors.specialty}>
			{#snippet children(control)}
				<input {...control} type="text" autocomplete="off" value={values.specialty ?? ''} />
			{/snippet}
		</FormField>
	</div>
	{#if editing}
		<StatusField
			value={values.status}
			error={errors.status}
			hint="Pelatih nonaktif tidak bisa dipilih untuk jadwal baru."
		/>
	{/if}
</div>
