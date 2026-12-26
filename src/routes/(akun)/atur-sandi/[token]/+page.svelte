<script lang="ts">
	import AccountForm from '#lib/components/akun/AccountForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Buat kata sandi baru | Ritma</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if data.valid}
	<h1 class="text-4xl sm:text-5xl">Buat kata sandi baru</h1>
	<p class="mt-2 text-lg">Setelah disimpan, masuk lagi dengan kata sandi ini di semua perangkat Anda.</p>
	<AccountForm
		fields={[
			{
				name: 'password',
				label: 'Kata sandi baru',
				type: 'password',
				autocomplete: 'new-password',
				hint: 'Minimal 8 huruf atau angka.'
			}
		]}
		submitLabel="Simpan kata sandi"
		errors={form?.errors ?? {}}
	/>
{:else}
	<h1 class="text-4xl sm:text-5xl">Tautan tidak berlaku</h1>
	<p class="mt-3 text-lg">
		Tautan ini sudah dipakai, kedaluwarsa, atau diganti dengan yang baru. Minta tautan baru ke pengurus klub
		Anda.
	</p>
	<a
		href="/masuk"
		class="mt-6 inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
	>
		Ke halaman masuk
	</a>
{/if}
