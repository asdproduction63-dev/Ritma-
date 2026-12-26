<script lang="ts">
	import AccountForm from '#lib/components/akun/AccountForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Masuk | Ritma</title></svelte:head>

<h1 class="text-4xl sm:text-5xl">Masuk</h1>
<p class="mt-2 text-lg">Buka jadwal, absensi, dan tagihan klub Anda.</p>
{#if data.passwordChanged}
	<p role="status" class="mt-6 rounded-base bg-mint px-4 py-3 font-semibold">
		Kata sandi sudah diganti. Masuk dengan kata sandi baru.
	</p>
{/if}

<AccountForm
	fields={[
		{ name: 'email', label: 'Email', type: 'email', autocomplete: 'email' },
		{ name: 'password', label: 'Kata sandi', type: 'password', autocomplete: 'current-password' }
	]}
	submitLabel="Masuk"
	values={form?.values}
	errors={form && 'errors' in form ? (form.errors ?? {}) : {}}
	message={form && 'message' in form ? form.message : undefined}
/>

<a
	href="/lupa-sandi"
	class="mt-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
>
	Lupa kata sandi?
</a>
<p class="mt-4">
	Belum punya akun?
	<a
		href="/daftar"
		class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
	>
		Daftarkan klub
	</a>
</p>
{#if data.demo}
	<p class="mt-6 rounded-base bg-mint px-4 py-3">
		Akun contoh di komputer ini: <strong>{data.demo.admin.email}</strong>, kata sandi
		<strong>{data.demo.admin.password}</strong>. Untuk melihat sebagai orang tua, pakai
		<strong>{data.demo.parentEmail}</strong> dengan kata sandi yang sama.
	</p>
{/if}
