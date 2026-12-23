<script lang="ts">
	import { navigating, page } from '$app/state';
	import logo from '#lib/assets/ritma-logo.svg';
	import type { Snippet } from 'svelte';

	interface Link {
		href: string;
		label: string;
		/** Alamat lain yang juga termasuk menu ini. */
		also?: string[];
	}
	interface Props {
		clubName: string;
		links?: Link[];
		children: Snippet;
	}
	let { clubName, links = [], children }: Props = $props();

	const covers = (href: string) =>
		href === '/' ? page.url.pathname === '/' : `${page.url.pathname}/`.startsWith(`${href}/`);
	/** Menu dengan alamat terpanjang yang cocok, karena /latihan/rapor juga diawali /latihan. */
	const current = $derived(
		links
			.filter(({ href, also = [] }) => [href, ...also].some(covers))
			.sort((a, b) => b.href.length - a.href.length)[0]
	);
</script>

{#if navigating.to}
	<p role="status" class="slow-only fixed inset-x-0 top-0 z-10 bg-pine py-1 text-center font-semibold text-mint">
		Memuat halaman...
	</p>
{/if}

<header class="border-b border-line">
	<div class="mx-auto grid max-w-6xl grid-cols-[auto_minmax(0,1fr)] items-center gap-x-6 px-4 sm:flex sm:gap-x-10 sm:px-8">
		<img src={logo} alt="Ritma" width="108" height="35" class="my-4" />
		<div class="flex min-w-0 items-center justify-end gap-4 sm:order-last sm:ml-auto">
			<p class="min-w-0 truncate font-semibold">{clubName}</p>
			<form method="post" action="/keluar">
				<button
					class="min-h-11 px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
				>
					Keluar
				</button>
			</form>
		</div>
		{#if links.length > 0}
			<nav aria-label="Menu utama" class="col-span-2 sm:self-stretch">
				<ul class="flex h-full flex-wrap justify-between gap-x-1.5 sm:justify-start sm:gap-6">
					{#each links as link (link.href)}
						<li class="flex">
							<a
								href={link.href}
								aria-current={link === current ? 'page' : undefined}
								class="flex min-h-11 items-center border-b-4 border-transparent pt-1 hover:border-line active:border-moss aria-[current=page]:border-pine aria-[current=page]:font-semibold"
							>
								{link.label}
							</a>
						</li>
					{/each}
				</ul>
			</nav>
		{/if}
	</div>
</header>

<main class="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-8">
	{@render children()}
</main>
