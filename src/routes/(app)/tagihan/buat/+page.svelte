<script lang="ts">
	import EmptyState from '#lib/components/anggota/EmptyState.svelte';
	import GenerateInvoicesForm from '#lib/components/tagihan/GenerateInvoicesForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Buat tagihan bulanan | Ritma</title>
</svelte:head>

<a
	href="/tagihan"
	class="-ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
>
	Kembali ke tagihan
</a>
<h1 class="mt-2 text-4xl sm:text-5xl">Buat tagihan bulanan</h1>
<p class="mt-2 mb-8 text-lg">Satu kali isi untuk satu kelompok atau semua anak aktif.</p>

{#if data.athletes.length === 0}
	<EmptyState
		text="Tagihan dibuat untuk anak yang aktif, dan klub ini belum punya data anak aktif."
		href="/anak/baru"
		action="Tambah anak"
	/>
{:else}
	<GenerateInvoicesForm
		teams={data.teams}
		athletes={data.athletes}
		billed={data.billed}
		periods={data.periods}
		initialPeriod={data.initialPeriod}
		initialTeamId={data.initialTeamId}
		rejected={form}
	/>
{/if}
