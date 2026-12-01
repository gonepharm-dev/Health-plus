<script lang="ts">
  import { goto } from '$app/navigation';
  import { Users, MessageSquare, Settings, Video } from 'lucide-svelte';
  import DashboardHeader from '$lib/components/dashboard/DashboardHeader.svelte';
  import ActionCard from '$lib/components/dashboard/ActionCard.svelte';

  const startInstantConsultation = () => goto('/appointment?role=doctor');

  const actions = [
    { href: '/records', title: 'Patient overview', description: 'See your patients and recent requests.', icon: Users },
    { href: '/messages', title: 'Messages', description: 'Chat with your patients.', icon: MessageSquare },
    { href: '/account', title: 'My account', description: 'Profile and settings.', icon: Settings }
  ];
</script>

<DashboardHeader subtitle="Start a consultation or catch up with your patients." />

<section class="overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 to-emerald-500 text-white shadow-lg">
  <div class="grid items-center gap-6 p-6 sm:p-8 md:grid-cols-5">
    <div class="md:col-span-3">
      <p class="text-sm font-medium text-emerald-100">Video consultation</p>
      <h2 class="mt-1 text-2xl font-bold sm:text-3xl">Start an instant consultation</h2>
      <p class="mt-2 max-w-md text-sm text-emerald-100">
        Open a secure room and share the link with your patient. Allow camera and microphone access when asked.
      </p>
      <button
        on:click={startInstantConsultation}
        class="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-emerald-700 shadow
          transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-600"
      >
        <Video class="h-4 w-4" />
        Start consultation
      </button>
    </div>
    <div class="hidden md:col-span-2 md:block">
      <img
        src="/medic.webp"
        alt=""
        class="mx-auto h-44 w-44 rounded-2xl object-cover ring-4 ring-white/30"
      />
    </div>
  </div>
</section>

<section class="mt-8" aria-labelledby="quick-actions">
  <h2 id="quick-actions" class="mb-4 text-lg font-semibold text-gray-900 dark:text-white">Quick actions</h2>
  <div class="grid gap-4 sm:grid-cols-2">
    {#each actions as action}
      <ActionCard {...action} />
    {/each}
  </div>
</section>
