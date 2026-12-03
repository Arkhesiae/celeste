<template>
  <v-card
    color="surfaceContainer"
    flat
    :style="{ opacity: transaction.belowMinimum ? 1 : opacity }"
    class="transaction-item pa-2 px-3 d-flex align-center justify-space-between"
    :class="{ 'transaction-item--short': transaction.belowMinimum }"
  >
    <div v-if="!isMobile" class="d-flex align-center flex-shrink-1">
      <div class="d-flex align-center justify-center avatar-container mr-2">
        <v-avatar size="36" class="">
          <template v-if="avatar">
            <v-img :src="`${API_URL}${avatar}`" alt="avatar" />
          </template>
          <template v-else>
            <span class="avatar-fallback text-body-medium">{{ getInitials(transaction.userName) }}</span>
          </template>
        </v-avatar>
      </div>
      <div class="d-flex flex-column">
        <div class="d-flex align-center">
          <span class="font-weight-bold text-body-medium text-truncate">{{ transaction.userName }}</span>
        </div>
        <div class="text-body-small text-medium-emphasis text-truncate">
          {{ transaction.description }}
        </div>
      </div>
    </div>
    <div v-else class="d-flex flex-column align-start flex-shrink-1">
      <div class="d-flex align-center ga-2 justify-start">
        <v-avatar size="16" class="">
          <template v-if="avatar">
            <v-img :src="`${API_URL}${avatar}`" alt="avatar" />
          </template>
          <template v-else>
            <span class="avatar-fallback text-title-small" style="font-size: 8px !important">{{
              getInitials(transaction.userName)
            }}</span>
          </template>
        </v-avatar>
        <span class="font-weight-bold text-title-small">{{ transaction.userName }}</span>
      </div>

      <div class="text-body-small text-medium-emphasis">
        {{ transaction.description }}
      </div>
    </div>
    <div class="d-flex flex-column align-end flex-shrink-0">
      <div class="d-flex ga-4 align-center">
        <v-chip
          v-if="transaction.status === 'completed'"
          color="success"
          rounded="lg"
          size="x-small"
          class="ml-2"
          label
        >
          Effectuée
        </v-chip>
        <!-- Jamais la couleur seule : l'icône et le texte le disent aussi -->
        <v-chip
          v-if="transaction.belowMinimum"
          color="error"
          rounded="lg"
          size="x-small"
          class="ml-2"
          prepend-icon="mdi-alert-circle-outline"
          label
          :title="`Ferait passer votre solde sous ${MIN_POINTS_BALANCE} : le transfert serait annulé`"
        >
          Sous {{ MIN_POINTS_BALANCE }}
        </v-chip>
        <v-chip
          v-else-if="transaction.status === 'pending'"
          color="pendingDemand"
          rounded="lg"
          size="x-small"
          class="ml-2"
          label
        >
          En attente
        </v-chip>
        <v-chip v-if="transaction.status === 'cancelled'" color="error" rounded="lg" size="x-small" class="ml-2" label>
          Annulée
        </v-chip>
        <span class="text-body-large font-weight-black" :class="{ 'text-error': transaction.belowMinimum }">
          {{ transaction.flow === 'received' ? '+' : '-' }}{{ transaction.amount }}
        </span>
      </div>
      <span class="text-body-small text-medium-emphasis mt-1">{{ transaction.effectiveDate }}</span>
    </div>
  </v-card>
</template>

<script setup>
import { useDirectory } from '@/queries/users';
import { API_URL } from '@/config/api';
import { MIN_POINTS_BALANCE } from '@/config/limits';

const BREAKPOINT = 500;
const cardRef = ref(null);
const width = ref(window.innerWidth);

const updateWidth = () => {
  if (cardRef.value) {
    width.value = cardRef.value.offsetWidth;
  } else {
    width.value = window.innerWidth;
  }
};

onMounted(() => {
  updateWidth();
  window.addEventListener('resize', updateWidth);
});
onUnmounted(() => {
  window.removeEventListener('resize', updateWidth);
});

const isMobile = computed(() => width.value < BREAKPOINT);

const { getUser } = useDirectory();

const avatar = computed(() => getUser(props.transaction.userId)?.avatar ?? '');

const props = defineProps({
  transaction: {
    type: Object,
    required: true,
  },
  opacity: {
    type: String,
    default: '1',
  },
});

function getInitials(name) {
  if (!name) return '';
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase();
}

</script>

<style scoped>
.transaction-item {
  border-radius: 16px !important;
  border-bottom: none;
}
/* Un transfert qui ferait passer sous le minimum : teinté et cerné de la couleur d’erreur */
.transaction-item--short {
  background: rgba(var(--v-theme-error), 0.12) !important;
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-error));
}

.avatar-fallback {
  background: #bdbdbd;
  color: #fff;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-weight: bold;
  font-size: 1.1rem;
}
.avatar-container {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background-color: rgba(var(--v-theme-onBackground), 0.12);
}
</style>
