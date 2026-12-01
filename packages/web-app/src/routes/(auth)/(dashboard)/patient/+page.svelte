<script lang="ts">
  import { goto } from '$app/navigation';
  import { CalendarPlus, MessageSquare, FileText, Settings, Video } from 'lucide-svelte';
  import DashboardHeader from '$lib/components/dashboard/DashboardHeader.svelte';
  import ActionCard from '$lib/components/dashboard/ActionCard.svelte';

  const joinConsultation = () => goto('/appointment?role=patient');

  const actions = [
    { href: '/bookings', title: 'Book an appointment', description: 'Pick a service and a time that suits you.', icon: CalendarPlus },
    { href: '/messages', title: 'Messages', description: 'Chat with your care team.', icon: MessageSquare },
    { href: '/records', title: 'Health records', description: 'Review your history and reports.', icon: FileText },
    { href: '/account', title: 'My account', description: 'Upcoming visits, profile and settings.', icon: Settings }
  ];
</script>

<DashboardHeader subtitle="Here is what you can do today." />

<section class="overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 to-blue-500 text-white shadow-lg">
  <div class="grid items-center gap-6 p-6 sm:p-8 md:grid-cols-5">
    <div class="md:col-span-3">
      <p class="text-sm font-medium text-blue-100">Video consultation</p>
      <h2 class="mt-1 text-2xl font-bold sm:text-3xl">Ready to see your doctor?</h2>
      <p class="mt-2 max-w-md text-sm text-blue-100">
        Join a secure video call. Allow camera and microphone access when your browser asks.
      </p>
      <button
        on:click={joinConsultation}
        class="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-blue-700 shadow
          transition hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-600"
      >
        <Video class="h-4 w-4" />
        Join consultation
      </button>
    </div>
    <div class="hidden md:col-span-2 md:block">
      <img
        src="/patient.gif"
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
