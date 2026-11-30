<script lang="ts">
  import { onMount } from 'svelte';
  import { auth } from '$lib/api';

  export let subtitle = '';

  let firstName = '';
  let greeting = 'Welcome';

  onMount(() => {
    const user = auth.user;
    const name: string = user?.full_name || user?.username || '';
    firstName = name.split(/\s+/)[0] ?? '';

    const hour = new Date().getHours();
    greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  });
</script>

<header class="mb-6">
  <h1 class="text-2xl font-bold text-gray-900 sm:text-3xl dark:text-white">
    {greeting}{firstName ? `, ${firstName}` : ''}
  </h1>
  {#if subtitle}
    <p class="mt-1 text-sm text-gray-600 sm:text-base dark:text-gray-300">{subtitle}</p>
  {/if}
</header>
