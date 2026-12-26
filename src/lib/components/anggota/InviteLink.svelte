<script lang="ts">
	interface Props {
		link: string;
		/** Pesan WhatsApp tanpa tautannya. */
		message: string;
		phone: string | null;
		/** Akibat bila tautannya dibuka orang yang salah. */
		warning: string;
		label?: string;
		validity?: string;
	}
	let {
		link,
		message,
		phone,
		warning,
		label = 'Tautan undangan',
		validity = '7 hari'
	}: Props = $props();

	const number = $derived((phone ?? '').replace(/\D/g, '').replace(/^0/, '62'));
	const whatsapp = $derived(
		`https://wa.me/${number}?text=${encodeURIComponent(`${message} ${link}`)}`
	);

	let copied = $state<'ya' | 'gagal' | null>(null);
	async function copy() {
		copied = await navigator.clipboard.writeText(link).then(
			() => 'ya' as const,
			() => 'gagal' as const
		);
	}
</script>

<p role="status" class="rounded-base bg-mint px-4 py-3 text-lg font-semibold">
	{label} sudah jadi. Kirim sekarang, karena tautan ini hanya ditampilkan sekali.
</p>
<label for="tautan" class="mt-6 block font-semibold">{label}</label>
<input
	id="tautan"
	readonly
	value={link}
	onfocus={(e) => e.currentTarget.select()}
	class="mt-1 block min-h-11 w-full rounded-base border-2 border-pine bg-white px-3"
/>
<div class="mt-4 flex flex-wrap gap-4">
	<a
		href={whatsapp}
		target="_blank"
		rel="noopener noreferrer"
		class="inline-flex min-h-11 items-center rounded-base bg-pine px-5 font-semibold text-mint hover:bg-moss active:bg-pine"
	>
		Kirim lewat WhatsApp
	</a>
	<button
		type="button"
		onclick={copy}
		class="inline-flex min-h-11 items-center rounded-base border-2 border-pine px-4 font-semibold hover:bg-mint active:bg-line"
	>
		Salin tautan
	</button>
</div>
<p role="status" class="mt-3 font-semibold empty:hidden">
	{#if copied === 'ya'}Tautan tersalin.{:else if copied === 'gagal'}Tidak bisa menyalin otomatis. Pilih
		tautannya, lalu salin sendiri.{/if}
</p>
<p class="mt-6">
	Berlaku {validity} dan hanya untuk satu orang. Jangan bagikan ke grup, karena {warning}
</p>
