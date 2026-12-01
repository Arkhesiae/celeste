<template>
  <v-card :class="smAndDown ? 'points-card-mobile' : 'points-card'" elevation="0" class="">
    <v-card-text class="pa-0 height-transition h-100">
      <div class="d-flex flex-column justify-space-between height-transition h-100">
        <!-- En-tête avec l'icône et le menu -->
        <div class="d-flex justify-space-between align-center mb-4">
          <div class="points-icon d-flex justify-center align-center">
            <Logo color="primary" style="margin-top: -2px; margin-left: 2px" />
          </div>
          <!-- <v-btn icon variant="text">
            <v-icon>mdi-dots-horizontal</v-icon>
          </v-btn> -->
        </div>

        <!-- Les points et le transfert, sur un fond effervescent : les bulles naissent juste au-dessus des transactions et s'effacent en montant. Tout au fond, la courbe des points -->
        <div class="points-fizz" :class="{ 'points-fizz--track': hasTrack }">
          <PointsTrack v-if="hasTrack" :balance="points" :transactions="transactions" />
          <ShapeFizz :count="fizzCount" :duration="fizzDuration" :floating="isBalanceEmpty" />

          <!-- Section des points -->
          <div class="points-section justify-center align-center flex-column mb-6">
            <transition v-if="points || points === 0" name="slide-points" mode="out-in">
              <div v-if="points > 99999" class="text-center text-title-large">
                <v-icon class="mb-1" size="x-large"> mdi-infinity </v-icon>
              </div>
              <div v-else :key="points" class="text-display-medium font-weight-bold text-center">
                {{ points }}
              </div>
            </transition>
            <div class="text-body-large text-center mb-1 mt-n1 opacity-50">points</div>
          </div>

          <!-- Boutons d'action -->
          <div class="d-flex justify-center align-center pb-3">
            <!-- Pas de `rounded` : le rayon (20 px) et le rayon à l'appui (8 px) viennent de la taille nommée « small » (settings.scss) -->
            <v-btn
              prepend-icon="mdi-transfer"
              color="secondary"
              size="small"
              variant="flat"
              class="transaction-button"
              @click="$emit('transfer')"
            >
              Transférer
            </v-btn>
          </div>
        </div>

        <!-- Historique des transactions : rien tant qu'il n'y en a aucune -->
        <v-progress-circular
          v-if="isLoading && !transactions.length"
          indeterminate
          color="primary"
          class="mx-auto my-4"
        />
        <div v-else-if="transactions.length" class="mt-3 pa-0">
          <template v-if="processedTransactions.length">
            <div class="text-title-medium mb-3">Dernière activité</div>
            <div class="ga-2 d-flex flex-column">
              <TransactionItem
                v-for="(transaction, index) in processedTransactions.slice(0, 2)"
                :key="index"
                color="surfaceContainerHigh"
                :transaction="transaction"
              />
            </div>
          </template>

          <!-- Transactions en attente -->
          <div v-if="pendingTransactions.length > 0" class="mt-4 ga-2 d-flex flex-column">
            <div class="text-title-small opacity-50 mb-2">Prochaines transactions en attente</div>
            <TransactionItem
              v-for="(transaction, index) in pendingTransactions.slice(0, 2)"
              :key="index"
              opacity="0.7"
              color="surfaceContainer"
              :transaction="transaction"
            />
          </div>

          <!-- Sous les listes qu'il prolonge ; présent aussi quand l'historique n'a que des transactions annulées, qui ne sont pas listées ici -->
          <v-btn
            variant="text"
            size="small"
            color="auto"
            block
            append-icon="mdi-chevron-right"
            class="mt-3"
            @click="$emit('show-history')"
          >
            Voir tout
          </v-btn>
        </div>
      </div>
    </v-card-text>
  </v-card>
</template>

<script setup>
import { useBalance, useTransactions } from '@/queries/points';
import { useDisplay } from 'vuetify';
import { useAuthStore } from '@/stores/authStore';
import PointsTrack from '@/components/Profile/PointsTrack.vue';
import { UNLIMITED_POINTS_THRESHOLD } from '@/config/limits';

const { points } = useBalance();
const { transactions, pendingTransactions, processedTransactions, loading: isLoading, isPending } = useTransactions();
const { smAndDown } = useDisplay();
const authStore = useAuthStore();

// La courbe attend le solde et l’historique (« pas encore lu » n’est pas « aucune transaction ») ; un compte de service n’en a pas
const hasTrack = computed(
  () => typeof points.value === 'number' && points.value < UNLIMITED_POINTS_THRESHOLD && !isPending.value,
);

// L'effervescence suit le solde : une bulle par point, `MAX_BUBBLES` au plus. À zéro ou en dessous, plus rien ne monte : quelques formes
// flottent. Rien tant que le solde n'est pas lu
const MAX_BUBBLES = 40;
const FLOATING_BUBBLES = 12;
const isBalanceEmpty = computed(() => typeof points.value === 'number' && points.value <= 0);
const fizzCount = computed(() => {
  if (isBalanceEmpty.value) return FLOATING_BUBBLES;
  return Math.min(Math.max(Math.floor(Number(points.value) || 0), 0), MAX_BUBBLES);
});

// Et monte d'autant plus vite : durée inversement proportionnelle au solde, bornée pour que quelques points ne figent pas les bulles
// (240 000 / nombre de bulles : 12 s jusqu'à 20, environ 5,8 s à 41, au plus vite au plafond de bulles, jamais sous MIN_FIZZ_DURATION)
const FIZZ_DURATION_BY_POINT = 240000;
const MIN_FIZZ_DURATION = 2400;
const MAX_FIZZ_DURATION = 12000;
const fizzDuration = computed(() =>
  Math.min(Math.max(Math.round(FIZZ_DURATION_BY_POINT / Math.max(fizzCount.value, 1)), MIN_FIZZ_DURATION), MAX_FIZZ_DURATION),
);

</script>

<style scoped>
.height-transition {
  transition: height 0.4s ease-in-out !important;
}

/* Le cadre des bulles : `isolation` les garde devant le fond de la carte, mais derrière les chiffres et le bouton */
.points-fizz {
  position: relative;
  isolation: isolate;
}

/* La courbe est posée bas : il lui faut de la place sous le bouton, avec le nom des mois */
.points-fizz--track {
  padding-bottom: 64px;
}

.transaction-button {
  box-shadow:
    0 4px 20px rgba(0, 0, 0, 0.096),
    0 0 0 1px rgba(255, 255, 255, 0.007),
    0 4px 8px rgba(0, 0, 0, 0.048);
}

.points-icon {
  background: rgba(var(--v-theme-background), 1);
  padding: 8px;
  width: 48px;
  height: 48px;
  border-radius: 118px;
}

.transaction-item:last-child {
  border-bottom: none;
}

.slide-points-enter-active,
.slide-points-leave-active {
  transition: all 0.4s ease-in-out;
  /* Adjust duration and easing as needed */
}

.slide-points-enter-from {
  transform: translateY(-50%);
  /* Slide from/to the top */
  opacity: 0;
}

.slide-points-leave-to {
  transform: translateY(50%);
  /* Slide from/to the top */
  opacity: 0;
}

</style>
