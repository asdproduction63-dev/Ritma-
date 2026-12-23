<script lang="ts">
	interface Props {
		href: string;
		name: string;
		detail: string;
		side?: string;
		inactive?: boolean;
	}
	let { href, name, detail, side, inactive = false }: Props = $props();
</script>

<li>
	<a
		{href}
		class="group flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 hover:bg-mint active:bg-line"
	>
		<span class="min-w-0 wrap-anywhere">
			<span class="block text-lg font-semibold underline underline-offset-4 group-hover:decoration-4">
				{name}
			</span>
			<span class="block text-moss">{detail}</span>
		</span>
		{#if side || inactive}
			<span class="sm:text-right">{inactive ? 'Nonaktif' : side}</span>
		{/if}
	</a>
</li>
