<script lang="ts">
	import { enhance } from '$app/forms';
	import InviteLink from '#lib/components/anggota/InviteLink.svelte';
	import PasswordReset from '#lib/components/anggota/PasswordReset.svelte';
	import { longDate, todayInJakarta } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const account = $derived(data.account);
	const link = $derived(form?.link);
	const solid =
		'inline-flex min-h-11 items-center rounded-base bg-pine px-5 font-semibold text-mint hover:bg-moss active:bg-pine';
</script>

<svelte:head><title>Akun pelatih | Ritma</title></svelte:head>

<a
	href={data.coachHref}
	class="-ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
>
	Kembali ke data pelatih
</a>
<h1 class="mt-2 text-4xl wrap-anywhere sm:text-5xl">Akun {account.name}</h1>

<div class="mt-6 max-w-2xl text-lg">
	{#if account.email}
		<p class="wrap-anywhere">Terhubung ke akun <strong>{account.email}</strong>.</p>
		<p class="mt-2">
			Pelatih melihat jadwal dan mengisi absensi kelompoknya saja. Tagihan dan data anggota tidak terlihat.
		</p>
		<PasswordReset name={account.name} phone={account.phone} link={form?.resetLink} />
		<details class="mt-8 text-base" open={form?.promoted === false}>
			<summary class="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4 hover:bg-mint active:bg-line">
				Jadikan pengurus juga
			</summary>
			<p class="mt-2">
				Akun ini jadi bisa melihat dan mengubah semua data klub, termasuk tagihan. Saat masuk, yang terbuka
				halaman pengurus.
			</p>
			{#if form?.promoted === false}
				<p role="alert" class="mt-3 font-semibold text-late">
					Tidak bisa dijadikan pengurus. Akun ini sudah menjadi pengurus klub, atau pelatihnya nonaktif.
				</p>
			{/if}
			<form method="post" action="?/jadikan" class="mt-4" {@attach enhance()}>
				<button class="min-h-11 rounded-base border-2 border-pine px-4 font-semibold hover:bg-mint active:bg-line">
					Ya, jadikan pengurus
				</button>
			</form>
		</details>
		<details class="mt-2 text-base">
			<summary class="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4 hover:bg-mint active:bg-line">
				Cabut akses pelatih ini
			</summary>
			<p class="mt-2">
				Pelatih ini tidak bisa masuk ke klub lagi. Datanya dan absensi yang sudah diisi tetap ada.
			</p>
			<form method="post" action="?/cabut" class="mt-4" {@attach enhance()}>
				<button
					class="min-h-11 rounded-base border-2 border-late px-4 font-semibold text-late hover:bg-late hover:text-paper active:bg-pine"
				>
					Ya, cabut akses
				</button>
			</form>
		</details>
	{:else if !account.isActive}
		<p>Pelatih ini nonaktif. Ubah statusnya menjadi aktif dulu sebelum mengundangnya.</p>
	{:else if link}
		<div class="text-base">
			<InviteLink
				{link}
				phone={account.phone}
				message="Halo {account.name}, Anda diundang menjadi pelatih di {data.clubName} lewat aplikasi Ritma. Buka tautan ini untuk membuat akun:"
				warning="siapa pun yang membukanya lebih dulu akan menjadi pelatih ini."
			/>
		</div>
	{:else}
		<p>
			Buat tautan undangan, lalu kirim ke pelatih. Dari tautan itu pelatih membuat akunnya sendiri.
		</p>
		{#if account.invitedUntil}
			<p class="mt-3">
				Undangan sebelumnya masih berlaku sampai {longDate(todayInJakarta(account.invitedUntil))}. Kalau
				Anda membuat yang baru, tautan lama tidak bisa dipakai lagi.
			</p>
		{/if}
		{#if form}
			<p role="alert" class="mt-3 font-semibold text-late">
				Tautan belum bisa dibuat. Muat ulang halaman ini, lalu coba lagi.
			</p>
		{/if}
		<form method="post" action="?/undang" class="mt-6 text-base" {@attach enhance()}>
			<button class={solid}>
				{account.invitedUntil ? 'Buat tautan baru' : 'Buat tautan undangan'}
			</button>
		</form>
	{/if}
</div>
