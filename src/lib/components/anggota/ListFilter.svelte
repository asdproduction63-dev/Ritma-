<script lang="ts">
	import type { Snippet } from 'svelte';
	import FilterSelect from '#lib/components/FilterSelect.svelte';
	import { statusOptions } from '#lib/search.ts';

	interface Props {
		action: string;
		status: string;
		search: string;
		/** Saringan tambahan sebelum status. */
		children?: Snippet;
	}
	let { action, status, search = $bindable(), children }: Props = $props();
</script>

<form {action} data-sveltekit-reset="false" class="mt-6 flex flex-wrap items-end gap-x-6 gap-y-3">
	{@render children?.()}
	<FilterSelect name="status" label="Status" value={status} options={statusOptions} />
	<div class="flex w-full items-center gap-3 sm:block sm:w-64">
		<label for="cari" class="w-20 shrink-0 font-semibold sm:block sm:w-auto">Cari nama</label>
		<!-- Tanpa atribut name, supaya nama anak tidak masuk ke alamat halaman. -->
		<input
			id="cari"
			type="search"
			autocomplete="off"
			bind:value={search}
			onkeydown={(e) => e.key === 'Enter' && e.preventDefault()}
			class="min-h-11 w-full min-w-0 flex-1 rounded-base border-2 border-pine bg-white px-3 sm:mt-1"
		/>
	</div>
	<noscript>
		<button class="min-h-11 rounded-base border-2 border-pine px-4 font-semibold">Terapkan</button>
	</noscript>
</form>
