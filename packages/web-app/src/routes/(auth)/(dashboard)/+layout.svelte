<script lang="ts">
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { auth } from '$lib/api';
  import UserCard from '$lib/components/dashboard/UserCard.svelte';
    import type { SvelteComponent } from 'svelte';
    import { Activity, Users, Calendar, Settings, MessageSquare, LogOut } from 'lucide-svelte';
	import type { NavigationItem } from '$lib/types/navigation';
    
    export let navigation: Array<{
      href: string;
      label: string;
      icon: typeof SvelteComponent;
      roles?: Array<'doctor' | 'patient'>;
    }>;
    
    export let onLogout: () => void = () => { auth.clear(); goto('/login'); };
    export let userRole: 'doctor' | 'patient' = 'patient';
    
    // Filter navigation items based on role
    $: filteredNavigation = navigation.filter(item => 
      !item.roles || item.roles.includes(userRole)
    );
    const doctorNavigation: NavigationItem[] = [
    {
      href: '/records',
      label: 'Appointments',
      icon: Calendar,
      roles: ['doctor']
    },
    {
      href: '/records',
      label: 'Patients',
      icon: Users,
      roles: ['doctor']
    },
    {
      href: '/messages',
      label: 'Consultations',
      icon: MessageSquare,
      roles: ['doctor']
    },
    {
      href: '/account',
      label: 'Settings',
      icon: Settings,
      roles: ['doctor']
    }
  ];

  const patientNavigation = [
    {
      href: '/account',
      label: 'My Appointments',
      icon: Calendar,
      roles: ['patient']
    },
    {
      href: '/bookings',
      label: 'Find Doctors',
      icon: Users,
      roles: ['patient']
    },
    {
      href: '/messages',
      label: 'My Consultations',
      icon: MessageSquare,
      roles: ['patient']
    },
    {
      href: '/records',
      label: 'Health Records',
      icon: Activity,
      roles: ['patient']
    },
    {
      href: '/account',
      label: 'Settings',
      icon: Settings,
      roles: ['patient']
    }
  ];

  // Determine user role based on URL
  $: isDoctor = $page.url.pathname.startsWith('/doctor');
  $: navigation = isDoctor ? doctorNavigation : patientNavigation;
  $: userRole = isDoctor ? 'doctor' : 'patient';


  function handleLogout() {
    
    console.log('Chill msee');
  }
</script>
<div class="mx-auto max-w-7xl px-4 py-6 sm:py-8">
  <!-- Mobile navigation -->
  <nav class="scrollbar-hide -mx-1 mb-6 overflow-x-auto lg:hidden" aria-label="Dashboard">
    <ul class="flex gap-2 px-1">
      {#each filteredNavigation as item}
        {@const active = $page.url.pathname === item.href}
        <li>
          <a
            href={item.href}
            aria-current={active ? 'page' : undefined}
            class="flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-medium shadow-sm transition-colors md:text-sm
              {active ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}"
          >
            <svelte:component this={item.icon} class="h-3.5 w-3.5" />
            <span>{item.label}</span>
          </a>
        </li>
      {/each}
      <li>
        <button
          on:click={onLogout}
          class="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 py-2 text-xs font-medium text-gray-600 shadow-sm
            transition-colors hover:bg-red-50 hover:text-red-600 md:text-sm"
        >
          <LogOut class="h-3.5 w-3.5" />
          <span>Logout</span>
        </button>
      </li>
    </ul>
  </nav>

  <div class="lg:grid lg:grid-cols-12 lg:gap-8">
    <!-- Desktop sidebar -->
    <aside class="hidden lg:col-span-3 lg:block xl:col-span-2">
      <div class="sticky top-8 rounded-2xl border border-gray-100 bg-white p-4 shadow-lg">
        <div class="border-b border-gray-100 pb-4">
          <UserCard />
        </div>

        <nav class="mt-4 space-y-1" aria-label="Dashboard">
          {#each filteredNavigation as item}
            {@const active = $page.url.pathname === item.href}
            <a
              href={item.href}
              aria-current={active ? 'page' : undefined}
              class="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors
                {active ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}"
            >
              <svelte:component
                this={item.icon}
                class="h-4 w-4 shrink-0 {active ? 'text-blue-600' : 'text-gray-400 group-hover:text-gray-600'}"
              />
              <span>{item.label}</span>
            </a>
          {/each}
        </nav>

        <div class="mt-4 border-t border-gray-100 pt-4">
          <button
            on:click={onLogout}
            class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-600
              transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <LogOut class="h-4 w-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </aside>

    <!-- Main content -->
    <main class="min-w-0 lg:col-span-9 xl:col-span-10">
      <slot />
    </main>
  </div>
</div>

<style>
  /* Hide scrollbar but maintain functionality */
  .scrollbar-hide {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
  .scrollbar-hide::-webkit-scrollbar {
    display: none;
  }
</style>
