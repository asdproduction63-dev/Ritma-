<script lang="ts">
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children, params }: LayoutProps = $props();

	const links = $derived([
		{ href: `/ortu/${params.id}/jadwal`, label: 'Jadwal' },
		{ href: `/ortu/${params.id}/tagihan`, label: 'Tagihan' },
		{ href: `/ortu/${params.id}/rapor`, label: 'Rapor' }
	]);
</script>

<a
	href="/ortu"
	class="-ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
>
	Kembali ke anak saya
</a>
<nav aria-label="Data anak" class="mt-2 mb-6">
	<ul class="flex flex-wrap gap-2">
		{#each links as link (link.href)}
			<li>
				<a
					href={link.href}
					aria-current={page.url.pathname === link.href ? 'page' : undefined}
					class="inline-flex min-h-11 items-center rounded-base border-2 border-pine px-3 font-semibold hover:bg-mint active:bg-line aria-[current=page]:bg-pine aria-[current=page]:text-mint sm:px-4"
				>
					{link.label}
				</a>
			</li>
		{/each}
	</ul>
</nav>
{@render children()}
