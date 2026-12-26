<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		label: string;
		detail: string;
		open: boolean;
		children: Snippet;
	}
	let { label, detail, open, children }: Props = $props();
</script>

<li>
	<details {open}>
		<summary class="min-h-14 cursor-pointer py-3 hover:bg-mint active:bg-line">
			<span class="text-lg font-semibold">{label}</span>
			<span class="block text-moss tabular-nums">{detail}</span>
		</summary>
		<ul class="mb-4 divide-y divide-line border-t border-line">{@render children()}</ul>
	</details>
</li>
