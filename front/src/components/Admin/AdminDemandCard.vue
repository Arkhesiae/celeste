<template>
  <v-card class="demand-card pa-6" elevation="0" variant="flat" color="surface">
    <v-card-item class="pa-0">
      <div class="d-flex align-start justify-space-between mb-4">
        <div class="d-flex align-center ga-2">
          <div class="d-flex align-center ga-2">
            <DemandTypeIcon :type="demand.type" />
            <span class="text-title-large font-weight-bold">{{ DEMAND_TYPES[demand.type]?.label }}</span>
          </div>
          <div class="d-flex align-center ga-2 cursor-pointer" @click="showContact(poster)">
            <UserAvatar :size="24" :user="poster" :ring="false" fallback="icon" />
            <span class="text-body-medium font-weight-bold">{{ fullName(poster) }}</span>
          </div>
        </div>

        <div class="d-flex align-end flex-column ga-2">
          <v-chip
            :color="DEMAND_STATUSES[demand.status]?.color"
            variant="tonal"
            size="small"
            rounded="lg"
            class="font-weight-bold"
          >
            {{ DEMAND_STATUSES[demand.status]?.label }}
          </v-chip>
          <v-chip size="x-small" variant="flat" color="surfaceContainerHigh" rounded="pill">
            <v-icon icon="mdi-clock-time-three-outline" size="x-small" class="mr-1" />
            Créée il y a {{ age }}
          </v-chip>
        </div>
      </div>

      <!-- Date et vacation -->
      <div class="mb-4">
        <div class="d-flex align-center ga-2 mb-2">
          <v-chip color="surface" size="x-small" rounded="lg" class="font-weight-bold text-onBackground">
            <v-icon icon="mdi-calendar" size="16" color="primary" />
            <span class="font-weight-bold">{{ dayLabel(posterDay(demand)) }}</span>
          </v-chip>
        </div>
        <div class="d-flex align-center ga-2">
          <v-icon icon="mdi-clock-outline" size="16" color="onSurface" />
          <span class="text-body-medium">{{ shiftName }}</span>
          <HourRange :hours="shiftHours" :ends-next-day="shiftHours.endsNextDay" />
        </div>
      </div>

      <div
        v-if="visibleComment"
        class="d-flex align-start ga-2 mb-4 pa-3 rounded-lg"
        style="background-color: rgba(var(--v-theme-onSurface), 0.04)"
      >
        <v-icon icon="mdi-comment-text-outline" size="16" color="primary" class="mt-1" />
        {{ visibleComment }}
      </div>

      <div v-if="demand?.accepterId" class="d-flex align-center justify-space-between">
        <div class="d-flex align-center ga-2">
          <v-icon icon="mdi-account-check-outline" size="20" color="success" />
          <span class="text-body-small font-weight-bold opacity-70">Accepteur</span>
        </div>
        <div class="d-flex align-center ga-2 cursor-pointer" @click="showContact(accepter)">
          <UserAvatar :size="24" :user="accepter" :ring="false" fallback="icon" />
          <span class="text-body-medium font-weight-bold">{{ fullName(accepter) }}</span>
        </div>
      </div>

      <!-- Points -->
      <v-divider class="my-3" />

      <div class="d-flex align-center justify-space-between">
        <span class="text-body-small font-weight-bold opacity-70">Points</span>
        <v-chip color="primary" variant="tonal" size="small" rounded="lg" class="font-weight-bold">
          <PointIcon :size="20" class="mr-1" />
          <span class="text-onBackground">{{ totalPoints }}</span>
          <v-icon v-if="hasVariablePoints" icon="mdi-tune" title="Points variables" />
        </v-chip>
      </div>
    </v-card-item>

    <!-- Dialog utilisateur -->
    <BaseDialog v-model="showUserDialogModal" title="Contact" max-width="350">
      <div class="d-flex flex-column ga-2">
        <div class="d-flex align-center ga-2">
          <UserAvatar :size="40" :user="selectedUserData" :ring="false" fallback="icon" />
          <div>
            <div class="text-body-large font-weight-bold">
              {{ fullName(selectedUserData) }}
            </div>
            <div class="text-body-small opacity-70">
              {{ selectedUserData?.email }}
            </div>
          </div>
        </div>
        <v-divider class="my-2" />
        <div class="text-body-small">
          <strong>Téléphone:</strong> {{ selectedUserData?.personalData?.phoneNumber || 'N/A' }}
        </div>
      </div>

      <template #actions>
        <v-spacer />
        <v-btn variant="text" @click="showUserDialogModal = false">Fermer</v-btn>
      </template>
    </BaseDialog>
  </v-card>
</template>

<script setup>
import { posterDay } from '@/utils/dayFields.js';
import { useDayFormat } from '@/composables/useDayFormat.js';
import { useDemandDisplay } from '@/composables/useDemandDisplay.js';
import { DEMAND_STATUSES, DEMAND_TYPES } from '@/utils/demandLabels';
import { fullName } from '@/utils/names';
import { getVisibleDemandComment } from '@/utils/demandComment';

const props = defineProps({
  demand: {
    type: Object,
    required: true,
  },
});

const { dayLabel } = useDayFormat();
const { poster, accepter, shiftName, shiftHours, hasVariablePoints, totalPoints, age } = useDemandDisplay(
  () => props.demand,
);
const showUserDialogModal = ref(false);
const selectedUserData = ref(null);

const visibleComment = computed(() => getVisibleDemandComment(props.demand?.comment));

const showContact = (user) => {
  selectedUserData.value = user;
  showUserDialogModal.value = true;
};
</script>

<style scoped>
.demand-card {
  transition: box-shadow 0.2s ease;
}

@media (hover: hover) {
  .demand-card:hover {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
  }
}
</style>
