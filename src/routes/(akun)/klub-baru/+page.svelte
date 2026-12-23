<script lang="ts">
	import AccountForm from '#lib/components/akun/AccountForm.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>Data klub | Ritma</title></svelte:head>

<h1 class="text-4xl sm:text-5xl">Data klub</h1>
<p class="mt-2 text-lg">Akun Anda sudah jadi. Isi data klub untuk mulai memakai Ritma.</p>

<AccountForm
	fields={[
		{ name: 'name', label: 'Nama klub' },
		{ name: 'sportType', label: 'Jenis olahraga', hint: 'Misalnya futsal, basket, atau voli.' },
		{ name: 'city', label: 'Kota' },
		{ name: 'address', label: 'Alamat latihan', type: 'area', optional: true },
		{ name: 'description', label: 'Deskripsi singkat', type: 'area', optional: true }
	]}
	submitLabel="Simpan klub"
	values={form?.values}
	errors={form?.errors ?? {}}
/>

<form method="post" action="/keluar" class="mt-6">
	<button
		class="-ml-2 min-h-11 px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
	>
		Keluar dari akun ini
	</button>
</form>
