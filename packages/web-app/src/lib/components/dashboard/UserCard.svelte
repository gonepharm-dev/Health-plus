<script lang="ts">
  import { onMount } from 'svelte';
  import { auth } from '$lib/api';

  let user: { full_name?: string; username?: string; email?: string; role?: string } | null = null;

  // localStorage is only available in the browser
  onMount(() => {
    user = auth.user;
  });

  $: name = user?.full_name || user?.username || user?.email?.split('@')[0] || 'Guest';
  $: initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'U';
  $: role = user?.role ?? '';
</script>

<div class="flex items-center gap-3">
  <div
    class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white"
  >
    {initials}
  </div>
  <div class="min-w-0">
    <p class="truncate text-sm font-semibold text-gray-900">{name}</p>
    {#if role}
      <p class="text-xs capitalize text-gray-500">{role}</p>
    {/if}
  </div>
</div>
