<script lang="ts">
	import AccountForm from '#lib/components/akun/AccountForm.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>Daftar akun pengurus | Ritma</title></svelte:head>

<h1 class="text-4xl sm:text-5xl">Daftar akun pengurus</h1>
<p class="mt-2 text-lg">Setelah ini Anda mengisi data klub.</p>

<AccountForm
	fields={[
		{ name: 'name', label: 'Nama Anda', autocomplete: 'name' },
		{ name: 'email', label: 'Email', type: 'email', autocomplete: 'email' },
		{
			name: 'password',
			label: 'Kata sandi',
			type: 'password',
			autocomplete: 'new-password',
			hint: 'Minimal 8 huruf atau angka.'
		}
	]}
	submitLabel="Buat akun"
	values={form?.values}
	errors={form && 'errors' in form ? (form.errors ?? {}) : {}}
	message={form && 'message' in form ? form.message : undefined}
/>

<p class="mt-8">
	Sudah punya akun?
	<a
		href="/masuk"
		class="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
	>
		Masuk
	</a>
</p>
