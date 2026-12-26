<script lang="ts">
	import { enhance } from '$app/forms';
	import InviteLink from './InviteLink.svelte';

	interface Props {
		name: string;
		phone: string | null;
		/** Hasil aksi `sandi`: tautannya, null bila ditolak, undefined bila belum diminta. */
		link: string | null | undefined;
		/** Isian tersembunyi yang menunjuk akunnya, bila satu halaman memuat beberapa akun. */
		target?: { name: string; value: string };
	}
	let { name, phone, link, target }: Props = $props();
</script>

{#if link}
	<div class="mt-4 text-base">
		<InviteLink
			{link}
			{phone}
			label="Tautan kata sandi"
			validity="24 jam"
			message="Halo {name}, buka tautan ini untuk membuat kata sandi Ritma yang baru:"
			warning="siapa pun yang membukanya bisa masuk ke akun ini."
		/>
	</div>
{:else}
	{#if link === null}
		<p role="alert" class="mt-3 text-base font-semibold text-late">
			Tautan tidak bisa dibuat. Akun ini juga terdaftar di klub lain, atau aksesnya sudah dicabut.
		</p>
	{/if}
	<form method="post" action="?/sandi" class="mt-4 text-base" {@attach enhance()}>
		{#if target}<input type="hidden" {...target} />{/if}
		<button
			aria-label="Buat tautan kata sandi baru untuk {name}"
			class="min-h-11 rounded-base border-2 border-pine px-4 font-semibold hover:bg-mint active:bg-line"
		>
			Buat tautan kata sandi baru
		</button>
	</form>
{/if}
