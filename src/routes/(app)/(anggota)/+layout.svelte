<script lang="ts">
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const links = [
		{ href: '/klub', label: 'Profil' },
		{ href: '/anak', label: 'Anak' },
		{ href: '/kelompok', label: 'Kelompok' },
		{ href: '/pelatih', label: 'Pelatih' },
		{ href: '/akses', label: 'Akses' }
	];
</script>

<nav aria-label="Data klub" class="mb-6">
	<ul class="flex flex-wrap gap-2">
		{#each links as link (link.href)}
			<li>
				<a
					href={link.href}
					aria-current={`${page.url.pathname}/`.startsWith(`${link.href}/`) ? 'page' : undefined}
					class="inline-flex min-h-11 items-center rounded-base border-2 border-pine px-3 font-semibold hover:bg-mint active:bg-line aria-[current=page]:bg-pine aria-[current=page]:text-mint sm:px-4"
				>
					{link.label}
				</a>
			</li>
		{/each}
	</ul>
</nav>
{@render children()}
