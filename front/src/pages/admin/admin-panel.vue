<template>
  <div class="admin-page">
    <!-- Le radar du tableau de bord, aux couleurs de l'administration -->
    <ParallaxLayer class="radar-layer">
      <ArtRadarField class="art art--radar admin-radar" :tones="RADAR_TONES" />
    </ParallaxLayer>

    <v-container class="admin-content">
      <MainTitle title="Administration" :subtitle="subtitle">
        <template #actions>
          <UndrawSafe class="art-illustration art-illustration--static admin-illustration" />
        </template>
      </MainTitle>

      <!-- Chiffres clés : chaque tuile mène à la liste correspondante -->
      <ul class="stat-grid mb-10" role="list" aria-label="Chiffres clés">
        <li v-for="stat in quickStats" :key="stat.key" class="d-flex">
          <RouterLink :to="stat.to" class="tile stat-tile w-100" :class="{ 'admin-tile--alert': stat.alert }">
            <ArtRadarRings :tone="stat.tone" :opacity="0.22" :decreasing="20" :origin="{ x: '100%', y: '0%' }" />
            <v-icon :icon="stat.icon" size="20" aria-hidden="true" />
            <span class="stat-tile__value text-headline-medium font-weight-bold">{{ loaded ? stat.value : '–' }}</span>
            <span class="text-body-small opacity-70">{{ stat.label }}</span>
            <v-chip v-if="stat.alert" size="x-small" color="pending" class="mt-1">À traiter</v-chip>
          </RouterLink>
        </li>
      </ul>

      <div class="section-grid">
        <section v-for="section in visibleSections" :key="section.id" :aria-labelledby="`admin-${section.id}`">
          <div class="d-flex align-center ga-3 mb-3">
            <ShapeBadge :shape="section.shape" :tone="section.tone" size="44px" aria-hidden="true">
              <v-icon :icon="section.icon" />
            </ShapeBadge>
            <div class="min-width-0">
              <h2 :id="`admin-${section.id}`" class="text-title-medium font-weight-bold ma-0">{{ section.title }}</h2>
              <p class="text-body-small opacity-60 ma-0">{{ section.description }}</p>
            </div>
          </div>

          <ul class="item-list" role="list">
            <li v-for="item in section.items" :key="item.id">
              <RouterLink :to="item.to" class="tile item-tile" :class="{ 'admin-tile--alert': item.count > 0 }">
                <v-icon :icon="item.icon" size="20" class="opacity-80" aria-hidden="true" />
                <span class="d-flex flex-column flex-grow-1 min-width-0">
                  <span class="text-body-medium font-weight-medium">{{ item.title }}</span>
                  <span class="text-body-small opacity-60">{{ item.subtitle }}</span>
                </span>
                <v-chip v-if="item.count > 0" size="small" color="pending">{{ item.count }}</v-chip>
                <v-icon icon="mdi-chevron-right" size="18" class="opacity-50" aria-hidden="true" />
              </RouterLink>
            </li>
          </ul>
        </section>
      </div>
    </v-container>
  </div>
</template>

<script setup>
definePage({
  name: 'admin-panel',
  path: '/admin/admin-panel',
});

import { UNLIMITED_POINTS_THRESHOLD } from '@/config/limits.js';
import { useAuthStore } from '@/stores/authStore';
import { useUserStore } from '@/stores/userStore';
import { useTicketStore } from '@/stores/ticketStore';

const authStore = useAuthStore();
const userStore = useUserStore();
const ticketStore = useTicketStore();

// Couleur de l'administration : la secondaire, avec la tertiaire en appoint
const RADAR_TONES = ['secondary', 'secondary', 'tertiary'];

const isMaster = computed(() => authStore.userData.adminType === 'master');
const subtitle = computed(
  () => `${authStore.userData.name} · ${isMaster.value ? 'Administrateur principal' : 'Administrateur local'}`,
);

// Les chiffres ne sont affichés qu'une fois lus : un « 0 » affiché pendant le chargement dirait qu'il n'y a rien à traiter
const loaded = ref(false);
const stats = ref({ totalUsers: 0, pendingUsers: 0, pendingTickets: 0 });

const quickStats = computed(() => [
  {
    key: 'totalUsers',
    value: stats.value.totalUsers,
    label: 'Utilisateurs',
    icon: 'mdi-account-group',
    tone: 'tertiary',
    to: '/admin/users',
  },
  {
    key: 'pendingUsers',
    value: stats.value.pendingUsers,
    label: 'Candidatures',
    icon: 'mdi-account-clock',
    tone: 'secondary',
    to: '/admin/users/candidatures',
    alert: stats.value.pendingUsers > 0,
  },
  {
    key: 'pendingTickets',
    value: stats.value.pendingTickets,
    label: 'Tickets ouverts',
    icon: 'mdi-account-question',
    tone: 'secondary',
    to: '/admin/tickets',
    alert: stats.value.pendingTickets > 0,
  },
]);

// Un administrateur principal sans centre choisit d'abord un centre (comme dans le tiroir de navigation)
const ownTeams = computed(() =>
  authStore.userData.centerId ? `/center/${authStore.userData.centerId}/teams` : '/center/centers',
);

// `master: true` : réservé à l'administrateur principal. `count` : ce qui attend, mis en évidence au-dessus de 0
const sections = computed(() => [
  {
    id: 'users',
    title: 'Utilisateurs',
    description: 'Comptes et permissions',
    icon: 'mdi-account-group',
    shape: 'hexagon',
    tone: 'secondary',
    items: [
      {
        id: 'pending-users',
        title: 'Candidatures en attente',
        subtitle: 'Approuver ou refuser les inscriptions',
        icon: 'mdi-account-clock',
        to: '/admin/users/candidatures',
        count: stats.value.pendingUsers,
      },
      {
        id: 'all-users',
        title: 'Tous les utilisateurs',
        subtitle: 'Rôles, désactivation, changements de centre',
        icon: 'mdi-account-multiple',
        to: '/admin/users',
      },
    ],
  },
  {
    id: 'centers',
    title: 'Centres et équipes',
    description: 'Organisation des centres',
    icon: 'mdi-office-building',
    shape: 'circle',
    tone: 'tertiary',
    items: [
      {
        id: 'all-centers',
        title: 'Tous les centres',
        subtitle: 'Créer et modifier les centres',
        icon: 'mdi-office-building-marker',
        to: '/center/centers',
        master: true,
      },
      {
        id: 'teams',
        title: isMaster.value ? 'Équipes par centre' : 'Mon centre',
        subtitle: 'Équipes et place dans le cycle',
        icon: 'mdi-account-group',
        to: ownTeams.value,
      },
      {
        id: 'center-demands',
        title: 'Demandes du centre',
        subtitle: 'Remplacements et permutations',
        icon: 'mdi-swap-horizontal',
        to: '/admin/demands',
      },
    ],
  },
  {
    id: 'support',
    title: 'Support',
    description: 'Tickets et e-mails',
    icon: 'mdi-help-circle',
    shape: 'square',
    tone: 'tertiary',
    items: [
      {
        id: 'tickets',
        title: 'Tickets de support',
        subtitle: 'Répondre aux demandes d’aide',
        icon: 'mdi-message-question',
        to: '/admin/tickets',
        count: stats.value.pendingTickets,
      },
      {
        id: 'emails',
        title: 'Gestion des e-mails',
        subtitle: 'Annonces et envois',
        icon: 'mdi-email',
        to: '/admin/emails',
      },
    ],
  },
  {
    id: 'system',
    title: 'Configuration',
    description: 'Réglages de l’application',
    icon: 'mdi-cog',
    shape: 'pentagon',
    tone: 'secondary',
    items: [
      {
        id: 'rules',
        title: 'Règles de l’application',
        subtitle: 'Paramètres de chaque centre',
        icon: 'mdi-server-security',
        to: '/admin/rules',
      },
      {
        id: 'banners',
        title: 'Bannières',
        subtitle: 'Messages du tableau de bord',
        icon: 'mdi-bullhorn',
        to: '/admin/banners',
      },
    ],
  },
]);

const visibleSections = computed(() =>
  sections.value.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.master || isMaster.value),
  })),
);

const loadStats = async () => {
  try {
    if (isMaster.value) {
      await userStore.fetchUsers();
    } else {
      await userStore.fetchUsersByCenter(authStore.userData.centerId);
    }
    await ticketStore.fetchTickets();

    stats.value = {
      // Sans les administrateurs créés au démarrage : ils ne comptent pas dans les statistiques
      totalUsers: userStore.users.filter((user) => !(user.points >= UNLIMITED_POINTS_THRESHOLD)).length,
      pendingUsers: userStore.users.filter((user) => user.registrationStatus === 'pending').length,
      pendingTickets: ticketStore.tickets.filter((ticket) => ticket.status !== 'closed').length,
    };
    loaded.value = true;
  } catch (error) {
    console.error('Erreur lors du chargement des statistiques:', error);
  }
};

onMounted(loadStats);
</script>

<style scoped>
.admin-page {
  position: relative;
  /* Le radar, décalé vers le bas par la parallaxe, ne doit pas allonger la page */
  overflow: clip;
}

.radar-layer {
  position: absolute;
  top: 0;
  right: 0;
  width: min(820px, 100vw);
  aspect-ratio: 1;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}

/* Plus effacé que sur le tableau de bord : les tuiles, translucides, passent par-dessus */
.admin-radar {
  color: rgb(var(--v-theme-secondary));
  opacity: 0.4;
}

.admin-content {
  position: relative;
  z-index: 1;
  max-width: 1100px;
}

.admin-illustration {
  width: clamp(96px, 28vw, 230px);
}

.stat-grid,
.item-list {
  list-style: none;
  padding: 0;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.section-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
  gap: 32px 24px;
}

.item-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* Les tuiles sont des liens ; leur accent est celui de l'administration */
.stat-tile,
.item-tile {
  --tile-accent: rgb(var(--v-theme-secondary));
  --tile-border: rgba(var(--v-theme-outlineVariant), 0.4);
  --tile-radius: 20px;
  text-decoration: none;
}

.stat-tile {
  gap: 0;
  padding: 16px;
  overflow: hidden;
  isolation: isolate;
}

.stat-tile__value {
  font-variant-numeric: tabular-nums;
}

.item-tile {
  flex-direction: row;
  align-items: center;
  gap: 12px;
  min-height: 64px;
  padding: 10px 16px;
  --tile-pressed-scale: 0.98;
}

/* Quelque chose attend : accent « en attente », toujours accompagné d'un texte ou d'un nombre */
.admin-tile--alert {
  --tile-accent: rgb(var(--v-theme-pending));
  --tile-border: rgba(var(--v-theme-pending), 0.7);
  --tile-bg: rgba(var(--v-theme-pending), 0.08);
}
</style>
