<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Control {
		id: string;
		name: string;
		'aria-invalid': 'true' | undefined;
		'aria-describedby': string | undefined;
		class: string;
	}

	interface Props {
		name: string;
		/** Diisi bila nama kolomnya dipakai lebih dari sekali di satu halaman. */
		id?: string;
		label: string;
		optional?: boolean;
		error?: string;
		children: Snippet<[Control]>;
	}

	let { name, id = name, label, optional = false, error, children }: Props = $props();
	const control = $derived<Control>({
		id,
		name,
		'aria-invalid': error ? 'true' : undefined,
		'aria-describedby': error ? `${id}-galat` : undefined,
		class: `mt-1 block min-h-11 w-full rounded-base border-2 bg-white px-3 py-2 ${error ? 'border-late' : 'border-pine'}`
	});
</script>

<div class="min-w-0">
	<label for={id} class="font-semibold">
		{label}{#if optional}<span class="font-normal text-moss">{' '}(boleh dikosongkan)</span>{/if}
	</label>
	{@render children(control)}
	{#if error}<p id="{id}-galat" class="mt-1 font-semibold text-late">{error}</p>{/if}
</div>
