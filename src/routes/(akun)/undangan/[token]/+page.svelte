<script lang="ts">
	import { enhance } from '$app/forms';
	import AccountForm from '#lib/components/akun/AccountForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const invitation = $derived(data.invitation);
	const message = $derived(form && 'message' in form ? form.message : undefined);
	const textLink =
		'inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2';
</script>

<svelte:head>
	<title>Undangan klub | Ritma</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if !invitation}
	<h1 class="text-4xl sm:text-5xl">Undangan tidak berlaku</h1>
	<p class="mt-3 text-lg">
		Tautan ini sudah dipakai, kedaluwarsa, atau diganti dengan yang baru. Minta tautan baru ke pengurus
		klub Anda.
	</p>
	<p class="mt-6">Sudah punya akun? <a href="/masuk" class={textLink}>Masuk</a></p>
{:else}
	<h1 class="text-4xl wrap-anywhere sm:text-5xl">Undangan dari {invitation.clubName}</h1>
	<p class="mt-3 text-lg">
		{#if invitation.childName}
			Anda diundang sebagai orang tua atau wali <strong>{invitation.childName}</strong>. Lewat Ritma, Anda
			bisa melihat jadwal, kehadiran, tagihan, dan rapornya.
		{:else if invitation.role === 'admin'}
			Anda diundang sebagai pengurus. Lewat Ritma, Anda bisa mengelola anggota, jadwal, tagihan, dan rapor
			klub.
		{:else}
			Anda diundang sebagai pelatih <strong>{invitation.name}</strong>. Lewat Ritma, Anda bisa melihat
			jadwal, mengisi absensi, dan mengisi rapor.
		{/if}
	</p>

	{#if data.user}
		<p class="mt-8 text-lg wrap-anywhere">
			Anda sedang masuk sebagai <strong>{data.user.name}</strong> ({data.user.email}).
		</p>
		{#if data.isAdmin}
			<p class="mt-3 rounded-base bg-mint px-4 py-3">
				Akun ini pengurus klub. Kalau undangan ini untuk orang lain, jangan diterima di sini. Kirim
				tautannya ke {{ parent: 'orang tua anak ini', coach: 'pelatih', admin: 'calon pengurus' }[invitation.role]}.
			</p>
		{/if}
		{#if message}<p role="alert" class="mt-3 font-semibold text-late">{message}</p>{/if}
		<form method="post" action="?/terima" class="mt-6" {@attach enhance()}>
			<button
				class="min-h-12 w-full rounded-base bg-pine px-6 font-semibold text-mint hover:bg-moss active:bg-pine"
			>
				Terima dengan akun ini
			</button>
		</form>
		<form method="post" action="/keluar" class="mt-4">
			<button
				class="-ml-2 min-h-11 px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
			>
				Keluar dari akun ini
			</button>
		</form>
	{:else}
		<AccountForm
			action="?/daftar"
			fields={[
				{ name: 'name', label: 'Nama Anda', autocomplete: 'name' },
				{ name: 'email', label: 'Email', type: 'email', autocomplete: 'email' },
				{
					name: 'password',
					label: 'Buat kata sandi',
					type: 'password',
					autocomplete: 'new-password',
					hint: 'Minimal 8 huruf atau angka.'
				}
			]}
			submitLabel="Buat akun dan terima"
			values={form?.values ?? { name: invitation.name, email: invitation.email }}
			errors={form && 'errors' in form ? (form.errors ?? {}) : {}}
			{message}
		/>
		<p class="mt-8">
			Sudah punya akun Ritma? <a href={data.signInHref} class={textLink}>Masuk dulu</a>
		</p>
	{/if}
{/if}
