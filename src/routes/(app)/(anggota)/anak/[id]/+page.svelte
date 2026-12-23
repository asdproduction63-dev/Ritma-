<script lang="ts">
	import AthleteFields from '#lib/components/anggota/AthleteFields.svelte';
	import MemberForm from '#lib/components/anggota/MemberForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Ubah data anak | Ritma</title></svelte:head>

<h1 class="text-4xl sm:text-5xl">Ubah data anak</h1>
<MemberForm cancelHref="/anak" rejected={!!form}>
	<AthleteFields
		values={form?.values ?? data.values}
		errors={form?.errors ?? {}}
		editing
		teams={data.teams}
		guardians={form?.guardians ?? data.guardians}
		guardianErrors={form?.guardianErrors ?? []}
		today={data.today}
	/>
</MemberForm>
