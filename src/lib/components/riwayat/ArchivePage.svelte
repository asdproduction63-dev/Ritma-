<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	import LoadError from '#lib/components/LoadError.svelte';
	import ArchiveFilter from './ArchiveFilter.svelte';
	import { archiveHref, type ArchiveOptions, type ArchiveQuery } from '#lib/archive.ts';

	interface Props {
		title: string;
		base: string;
		query: ArchiveQuery;
		options: ArchiveOptions;
		rows: Promise<T[]>;
		/** Ditampilkan bila pilihan itu tidak punya data. */
		emptyText: string;
		/** Ditampilkan bila klub ini belum punya data sama sekali. */
		start: { text: string; href: string; label: string };
		children: Snippet<[T[]]>;
	}
	let { title, base, query, options, rows, emptyText, start, children }: Props = $props();

	const links = [
		{ href: '/riwayat/absensi', label: 'Absensi' },
		{ href: '/riwayat/tagihan', label: 'Tagihan' },
		{ href: '/riwayat/rapor', label: 'Rapor' }
	];
</script>

<svelte:head><title>{title} {query.year} | Ritma</title></svelte:head>

<nav aria-label="Riwayat" class="mb-6">
	<ul class="flex flex-wrap gap-2">
		{#each links as link (link.href)}
			<li>
				<a
					href={archiveHref(link.href, query)}
					aria-current={link.href === base ? 'page' : undefined}
					class="inline-flex min-h-11 items-center rounded-base border-2 border-pine px-3 font-semibold hover:bg-mint active:bg-line aria-[current=page]:bg-pine aria-[current=page]:text-mint sm:px-4"
				>
					{link.label}
				</a>
			</li>
		{/each}
	</ul>
</nav>
<h1 class="text-4xl sm:text-5xl">{title}</h1>

{#if options.years.length > 0}<ArchiveFilter {base} {query} {options} />{/if}

<div class="mt-8">
	{#await rows}
		<p role="status" class="text-lg">Memuat riwayat...</p>
		<div class="mt-6 h-64 rounded-base bg-mint" aria-hidden="true"></div>
	{:then list}
		{#if options.years.length === 0}
			<p class="max-w-prose text-lg">{start.text}</p>
			<a
				href={start.href}
				class="mt-4 inline-flex min-h-11 items-center rounded-base bg-pine px-5 font-semibold text-mint hover:bg-moss active:bg-pine"
			>
				{start.label}
			</a>
		{:else if list.length === 0}
			<p class="max-w-prose text-lg">{emptyText}</p>
			{#if query.month || query.teamId || query.athleteId}
				<a
					href={archiveHref(base, { year: query.year })}
					class="mt-2 -ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
				>
					Tampilkan semua data {query.year}
				</a>
			{/if}
		{:else}
			{@render children(list)}
		{/if}
	{:catch}
		<LoadError
			title="Riwayat gagal dimuat"
			retryHref={archiveHref(base, query)}
			retryLabel="Muat ulang riwayat"
		/>
	{/await}
</div>
