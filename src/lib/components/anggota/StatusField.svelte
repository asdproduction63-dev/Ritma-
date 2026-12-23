<script lang="ts">
	import FormField from '#lib/components/FormField.svelte';

	let { value, hint, error }: { value: string; hint: string; error?: string } = $props();
</script>

<div>
	<FormField name="status" label="Status" {error}>
		{#snippet children(control)}
			<select {...control} {value}>
				<option value="aktif">Aktif</option>
				<option value="nonaktif">Nonaktif</option>
			</select>
		{/snippet}
	</FormField>
	<p class="mt-1 text-moss">{hint}</p>
</div>
