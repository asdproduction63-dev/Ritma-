<script lang="ts">
	import { page } from '$app/state';

	let { title, href, action }: { title: string; href: string; action: string } = $props();
</script>

{#if page.url.searchParams.has('tersimpan')}
	<p role="status" class="mb-6 rounded-base bg-mint px-4 py-3 font-semibold">Data tersimpan.</p>
{/if}
<div class="flex flex-wrap items-center justify-between gap-4">
	<h1 class="text-4xl sm:text-5xl">{title}</h1>
	<a
		{href}
		class="inline-flex min-h-11 items-center rounded-base bg-pine px-5 font-semibold text-mint hover:bg-moss active:bg-pine"
	>
		{action}
	</a>
</div>
