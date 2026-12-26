<script lang="ts">
	import { clubFields } from '#lib/club-fields.ts';
	import ListHeader from '#lib/components/anggota/ListHeader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Profil klub | Ritma</title></svelte:head>

<ListHeader title="Profil klub" href="/klub/ubah" action="Ubah profil" />

<dl class="mt-8 max-w-2xl divide-y divide-line border-y border-line">
	{#each clubFields as { name, label } (name)}
		<div class="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
			<dt class="text-moss">{label}</dt>
			<dd class={['min-w-0 wrap-anywhere whitespace-pre-line', data.profile[name] ? 'font-semibold' : 'text-moss']}>{data.profile[name] ?? 'Belum diisi'}</dd>
		</div>
	{/each}
</dl>
