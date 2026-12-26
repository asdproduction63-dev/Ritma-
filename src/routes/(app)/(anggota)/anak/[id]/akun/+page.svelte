<script lang="ts">
	import { enhance } from '$app/forms';
	import InviteLink from '#lib/components/anggota/InviteLink.svelte';
	import PasswordReset from '#lib/components/anggota/PasswordReset.svelte';
	import { longDate, todayInJakarta } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const button =
		'inline-flex min-h-11 items-center rounded-base bg-pine px-5 font-semibold text-mint hover:bg-moss active:bg-pine';
</script>

<svelte:head><title>Akun orang tua | Ritma</title></svelte:head>

<a
	href={data.athleteHref}
	class="-ml-2 inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
>
	Kembali ke data anak
</a>
<h1 class="mt-2 text-3xl wrap-anywhere sm:text-5xl">Akun orang tua {data.athleteName}</h1>
<p class="mt-3 max-w-2xl text-lg">
	Orang tua yang terhubung bisa melihat jadwal, kehadiran, tagihan, dan rapor anak ini. Mereka tidak bisa
	mengubah apa pun.
</p>

{#if data.guardians.length === 0}
	<p class="mt-8 text-lg">Belum ada orang tua yang dicatat untuk anak ini.</p>
	<a href={data.athleteHref} class="{button} mt-4">Tambah orang tua di data anak</a>
{:else}
	<ul class="mt-8 max-w-2xl divide-y divide-line border-y border-line">
		{#each data.guardians as guardian (guardian.id)}
			<li class="py-5">
				<h2 class="text-2xl wrap-anywhere">{guardian.name}</h2>
				<p class="text-moss capitalize">{guardian.relation}</p>
				{#if guardian.email}
					<p class="mt-2 wrap-anywhere">Terhubung ke akun <strong>{guardian.email}</strong>.</p>
					<PasswordReset
						name={guardian.name}
						phone={guardian.phone}
						link={form?.guardianId === guardian.id ? form.resetLink : undefined}
						target={{ name: 'wali', value: guardian.id }}
					/>
					<details class="mt-2">
						<summary
							class="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
						>
							Cabut akses {guardian.name}
						</summary>
						<p class="mt-2">Akun ini tidak bisa melihat data {data.athleteName} lagi.</p>
						<form method="post" action="?/cabut" class="mt-4" {@attach enhance()}>
							<input type="hidden" name="wali" value={guardian.id} />
							<button
								class="min-h-11 rounded-base border-2 border-late px-4 font-semibold text-late hover:bg-late hover:text-paper active:bg-pine"
							>
								Ya, cabut akses
							</button>
						</form>
					</details>
				{:else if form?.link && form.guardianId === guardian.id}
					<div class="mt-4">
						<InviteLink
							link={form.link}
							phone={guardian.phone}
							message="Halo {guardian.name}, {data.clubName} mengundang Anda melihat jadwal, kehadiran, tagihan, dan rapor {data.athleteName} di aplikasi Ritma. Buka tautan ini untuk membuat akun:"
							warning="siapa pun yang membukanya lebih dulu bisa melihat data anak ini."
						/>
					</div>
				{:else}
					<p class="mt-2">
						{#if guardian.invitedUntil}
							Undangan sebelumnya berlaku sampai {longDate(todayInJakarta(guardian.invitedUntil))}. Kalau
							Anda membuat yang baru, tautan lama tidak bisa dipakai lagi.
						{:else}
							Belum punya akun.
						{/if}
					</p>
					{#if form && form.guardianId === guardian.id}
						<p role="alert" class="mt-2 font-semibold text-late">
							Tautan belum bisa dibuat. Muat ulang halaman ini, lalu coba lagi.
						</p>
					{/if}
					<form method="post" action="?/undang" class="mt-3" {@attach enhance()}>
						<input type="hidden" name="wali" value={guardian.id} />
						<button class={button} aria-label="Buat tautan undangan untuk {guardian.name}">
							{guardian.invitedUntil ? 'Buat tautan baru' : 'Buat tautan undangan'}
						</button>
					</form>
				{/if}
			</li>
		{/each}
	</ul>
{/if}
