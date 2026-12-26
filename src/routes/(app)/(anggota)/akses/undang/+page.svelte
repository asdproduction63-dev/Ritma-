<script lang="ts">
	import FormField from '#lib/components/FormField.svelte';
	import InviteLink from '#lib/components/anggota/InviteLink.svelte';
	import MemberForm from '#lib/components/anggota/MemberForm.svelte';
	import type { Errors, Values } from '#lib/account-form.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const invited = $derived(form && 'invited' in form ? form.invited : undefined);
	const errors = $derived<Errors>((form && 'errors' in form && form.errors) || {});
	const values = $derived<Values>((form && 'values' in form && form.values) || {});
</script>

<svelte:head><title>Undang pengurus | Ritma</title></svelte:head>

<h1 class="text-4xl sm:text-5xl">Undang pengurus</h1>

{#if invited}
	<div class="mt-8 max-w-2xl">
		<InviteLink
			link={invited.link}
			phone={invited.phone}
			message="Halo {invited.name}, Anda diundang menjadi pengurus {data.clubName} di aplikasi Ritma. Buka tautan ini untuk membuat akun:"
			warning="siapa pun yang membukanya lebih dulu bisa melihat dan mengubah semua data klub."
		/>
		<a
			href="/akses"
			class="mt-6 inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:decoration-4 active:decoration-2"
		>
			Kembali ke akses klub
		</a>
	</div>
{:else}
	<p class="mt-3 max-w-2xl text-lg">
		Pengurus baru bisa melihat dan mengubah semua data klub, termasuk tagihan. Undang hanya orang yang Anda
		percaya.
	</p>
	<MemberForm cancelHref="/akses" rejected={!!form} submitLabel="Buat tautan undangan">
		<div class="grid gap-6 sm:grid-cols-2">
			<FormField name="name" label="Nama pengurus" error={errors.name}>
				{#snippet children(control)}
					<input {...control} type="text" required autocomplete="off" value={values.name ?? ''} />
				{/snippet}
			</FormField>
			<div>
				<FormField name="phone" label="Nomor WhatsApp" optional error={errors.phone}>
					{#snippet children(control)}
						<input {...control} type="tel" autocomplete="off" value={values.phone ?? ''} />
					{/snippet}
				</FormField>
				<p class="mt-1 text-moss">Dipakai untuk membuka chat, tidak disimpan.</p>
			</div>
		</div>
	</MemberForm>
{/if}
