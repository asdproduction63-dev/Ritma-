<script lang="ts">
	import { navigating, page } from '$app/state';
	import logo from '#lib/assets/ritma-logo.svg';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const links = [
		{ href: '/', label: 'Ringkasan' },
		{ href: '/jadwal', label: 'Jadwal' },
		{ href: '/tagihan', label: 'Tagihan' }
	];
	const isCurrent = (href: string) =>
		href === '/'
			? page.url.pathname === '/'
			: page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
</script>

{#if navigating.to}
	<p role="status" class="slow-only fixed inset-x-0 top-0 z-10 bg-pine py-1 text-center font-semibold text-mint">
		Memuat halaman...
	</p>
{/if}

<header class="border-b border-line">
	<div class="mx-auto flex max-w-6xl flex-wrap items-center gap-x-10 px-4 sm:px-8">
		<img src={logo} alt="Ritma" width="108" height="35" class="my-4" />
		<p class="ml-auto text-right font-semibold sm:order-last">{data.clubName}</p>
		<nav aria-label="Menu utama" class="w-full sm:w-auto sm:self-stretch">
			<ul class="flex h-full gap-6">
				{#each links as link (link.href)}
					<li class="flex">
						<a
							href={link.href}
							aria-current={isCurrent(link.href) ? 'page' : undefined}
							class="flex min-h-11 items-center border-b-4 border-transparent pt-1 hover:border-line active:border-moss aria-[current=page]:border-pine aria-[current=page]:font-semibold"
						>
							{link.label}
						</a>
					</li>
				{/each}
			</ul>
		</nav>
	</div>
</header>

<main class="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-8">
	{@render children()}
</main>
