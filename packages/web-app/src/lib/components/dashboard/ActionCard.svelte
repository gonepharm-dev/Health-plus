<script lang="ts">
  import type { ComponentType } from 'svelte';

  export let href: string;
  export let title: string;
  export let description = '';
  export let icon: ComponentType;
</script>

<a
  {href}
  class="group flex items-start gap-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition
    hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
>
  <span
    class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white"
  >
    <svelte:component this={icon} class="h-5 w-5" />
  </span>
  <span class="min-w-0">
    <span class="block font-semibold text-gray-900">{title}</span>
    {#if description}
      <span class="mt-0.5 block text-sm text-gray-500">{description}</span>
    {/if}
  </span>
</a>
