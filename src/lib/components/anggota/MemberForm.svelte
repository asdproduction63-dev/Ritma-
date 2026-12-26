<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';

	interface Props {
		cancelHref: string;
		/** Tombol kedua untuk mengisi beberapa data berturut-turut. */
		again?: boolean;
		rejected: boolean;
		submitLabel?: string;
		children: Snippet;
	}
	let { cancelHref, again = false, rejected, submitLabel = 'Simpan', children }: Props = $props();

	let saving = $state(false);
	let offline = $state(false);
	let form: HTMLFormElement;

	const submit: SubmitFunction = () => {
		saving = true;
		offline = false;
		return async ({ result, update }) => {
			if (result.type === 'error') offline = true;
			else await update({ reset: false });
			saving = false;
			await tick();
			form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
		};
	};
</script>

<form bind:this={form} method="post" novalidate class="mt-8 max-w-2xl" {@attach enhance(submit)}>
	{@render children()}

	<div role="alert" class="mt-6 font-semibold text-late empty:hidden">
		{#if offline}
			<p>Belum tersimpan. Periksa koneksi internet, lalu tekan {submitLabel} lagi.</p>
		{:else if rejected}
			<p>Belum tersimpan. Perbaiki isian yang bertanda merah.</p>
		{/if}
	</div>

	<div class="mt-6 flex flex-wrap items-center gap-4">
		<button
			disabled={saving}
			class="min-h-11 rounded-base bg-pine px-6 font-semibold text-mint hover:bg-moss active:bg-pine disabled:cursor-not-allowed disabled:bg-moss"
		>
			{saving ? 'Menyimpan...' : submitLabel}
		</button>
		{#if again}
			<button
				name="lagi"
				value="1"
				disabled={saving}
				class="min-h-11 rounded-base border-2 border-pine px-5 font-semibold hover:bg-mint active:bg-line disabled:cursor-not-allowed disabled:text-moss"
			>
				Simpan, lalu tambah lagi
			</button>
		{/if}
		<a
			href={cancelHref}
			class="inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4 hover:bg-mint active:bg-line"
		>
			Batal
		</a>
	</div>
</form>
