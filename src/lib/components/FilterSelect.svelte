<script lang="ts">
	interface Props {
		name: string;
		label: string;
		value: string;
		options: { value: string; label: string }[];
	}

	let { name, label, value, options }: Props = $props();
</script>

<!-- Langsung menyaring saat diganti. Tanpa JavaScript, formulirnya punya tombol Terapkan. -->
<div class="flex w-full items-center gap-3 sm:block sm:w-auto">
	<label for={name} class="w-20 shrink-0 font-semibold sm:block sm:w-auto">{label}</label>
	<select
		id={name}
		{name}
		{value}
		onchange={(e) => e.currentTarget.form?.requestSubmit()}
		class="min-h-11 min-w-0 flex-1 sm:mt-1 rounded-base border-2 border-pine bg-paper px-2 sm:px-3 hover:bg-mint"
	>
		{#each options as option (option.value)}
			<option value={option.value}>{option.label}</option>
		{/each}
	</select>
</div>
