<script lang="ts">
	import { clubFields } from '#lib/club-fields.ts';
	import MemberForm from '#lib/components/anggota/MemberForm.svelte';
	import FormField from '#lib/components/FormField.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const values = $derived(form?.values ?? data.values);
	const errors = $derived(form?.errors ?? {});
</script>

<svelte:head><title>Ubah profil klub | Ritma</title></svelte:head>

<h1 class="text-4xl sm:text-5xl">Ubah profil klub</h1>
<MemberForm cancelHref="/klub" rejected={!!form}>
	<div class="grid gap-6">
		{#each clubFields as { name, label, type, optional, hint } (name)}
			<div>
				<FormField {name} {label} {optional} error={errors[name]}>
					{#snippet children(control)}
						{#if type === 'area'}
							<textarea {...control} rows="3">{values[name] ?? ''}</textarea>
						{:else}
							<input {...control} autocomplete="off" required value={values[name] ?? ''} />
						{/if}
					{/snippet}
				</FormField>
				{#if hint && !errors[name]}<p class="mt-1 text-moss">{hint}</p>{/if}
			</div>
		{/each}
	</div>
</MemberForm>
