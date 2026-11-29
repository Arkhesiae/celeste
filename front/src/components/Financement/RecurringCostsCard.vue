<template>
  <v-card elevation="0" class="pa-6" color="surfaceContainerLow">
    <div class="d-flex align-center justify-space-between mb-8">
      <span
        class="text-body-medium font-weight-medium"
        style="font-family: 'Roboto', sans-serif; font-weight: 700 !important ; font-size: 1.2rem"
      >
        <v-icon icon="mdi-calendar-month" color="secondary" class="mr-2" size="16" />
        Coûts Récurrents
      </span>
    </div>

    <v-list class="bg-transparent">
      <v-list-item v-for="(cout, index) in recurringCosts" :key="index" class="mb-2 rounded-lg">
        <div class="d-flex align-center ga-5">
          <v-icon
            :icon="cout.icon"
            :color="`rgba(var(--v-theme-primary), ${costPercentage(cout, totalAnnualCosts)})`"
            size="20"
          />
          <div class="d-flex flex-column">
            <v-list-item-title class="font-weight-medium">
              {{ cout.nom }}
            </v-list-item-title>
            <v-list-item-subtitle class="mt-1">
              {{ cout.description }}
            </v-list-item-subtitle>
          </div>
        </div>
        <template #append>
          <div class="text-right">
            <div class="font-weight-bold">{{ cout.cout }}€</div>
            <div class="text-body-small text-medium-emphasis">
              {{ cout.periodicite }}
            </div>
          </div>
        </template>
      </v-list-item>
    </v-list>
    <v-divider class="my-4" />
    <div class="d-flex justify-space-between align-center">
      <span class="text-title-large font-weight-medium">Total Annuel</span>
      <span class="text-title-large font-weight-bold">{{ totalAnnualCosts }}€</span>
    </div>
    <!-- Métriques importantes -->
  </v-card>
  <v-row class="my-16">
    <v-col cols="12" md="6">
      <div class="text-center pa-4 rounded-xl bg-onBackground">
        <v-icon icon="mdi-account-group" size="32" class="mb-2" />
        <div class="text-title-large font-weight-bold">
          {{ userCount }}
        </div>
        <div class="text-body-small">Utilisateurs actifs</div>
      </div>
    </v-col>
    <v-col cols="12" md="6">
      <div class="text-center pa-4 rounded-xl bg-surfaceContainerHighest">
        <v-icon icon="mdi-currency-eur" size="32" class="mb-2" />
        <div class="text-title-large font-weight-bold">{{ costPerUser }}€</div>
        <div class="text-body-small">Coût par utilisateur/an</div>
      </div>
    </v-col>
  </v-row>
</template>

<script setup>
import { storeToRefs } from 'pinia';
import { useFunding } from '@/composables/useFunding';
import { useStatStore } from '@/stores/statStore';

const costPercentage = computed(() => (cout, totalAnnualCosts) => {
  if (!cout || !totalAnnualCosts) return 0;
  const occurence =
    cout?.periodicite === 'mois' ? 12 : cout?.periodicite === 'annuel' ? 1 : cout?.periodicite === 'semestriel' ? 2 : 1;
  const percentage = ((cout?.cout * occurence) / totalAnnualCosts) * 100;

  return Math.min(1, Math.random() * 0.01 + 0.2 + percentage / 100);
});

const funding = useFunding();
const statStore = useStatStore();

const recurringCosts = computed(() => funding.recurringCosts);
const totalAnnualCosts = computed(() => funding.totalAnnualCosts);

const costPerUser = computed(() => Math.round((totalAnnualCosts.value / statStore.totalUsers) * 100) / 100);

const { totalUsers: userCount } = storeToRefs(statStore);

onMounted(() => {
  // Sans le nombre d'utilisateurs, la carte reste affichée sans le coût par personne
  statStore.fetchStats().catch((error) => console.error('Erreur lors de la récupération des statistiques :', error));
});
</script>
