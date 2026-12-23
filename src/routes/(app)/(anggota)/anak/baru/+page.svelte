<script lang="ts">
	import AthleteFields from '#lib/components/anggota/AthleteFields.svelte';
	import MemberForm from '#lib/components/anggota/MemberForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Tambah anak | Ritma</title></svelte:head>

{#if data.previous && !form}
	<p role="status" class="mb-6 rounded-base bg-mint px-4 py-3 font-semibold">
		Data anak tersimpan. Silakan isi anak berikutnya.
	</p>
{/if}
<h1 class="text-4xl sm:text-5xl">Tambah anak</h1>
{#key data.previous}
	<MemberForm cancelHref="/anak" again rejected={!!form}>
		<AthleteFields
			values={form?.values ?? data.values}
			errors={form?.errors ?? {}}
			teams={data.teams}
			guardians={form?.guardians ?? []}
			guardianErrors={form?.guardianErrors ?? []}
			today={data.today}
		/>
	</MemberForm>
{/key}
