<script lang="ts">
	import CoachFields from '#lib/components/anggota/CoachFields.svelte';
	import MemberForm from '#lib/components/anggota/MemberForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Ubah data pelatih | Ritma</title></svelte:head>

<h1 class="text-4xl sm:text-5xl">Ubah data pelatih</h1>
<MemberForm cancelHref="/pelatih" rejected={!!form}>
	<CoachFields values={form?.values ?? data.values} errors={form?.errors ?? {}} editing />
</MemberForm>
