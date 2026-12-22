<template>
  <!-- Avant le début de la campagne, seul le compte à rebours est montré -->
  <v-row v-if="!started" justify="center" class="mb-12">
    <v-col cols="12" sm="10" md="8" lg="8">
      <v-card variant="outlined" class="countdown-card text-center pa-6" role="timer" :aria-label="countdownLabel">
        <v-icon icon="mdi-calendar-clock-outline" size="32" color="primary" class="mb-3" />
        <h2 class="campaign-title mb-1">Prochaine campagne de financement</h2>
        <p class="text-body-medium text-medium-emphasis mb-5">À partir du {{ startLabel }}</p>

        <ul class="countdown" aria-hidden="true">
          <li v-for="unit in countdownUnits" :key="unit.label" class="countdown__unit">
            <span class="countdown__value">{{ unit.value }}</span>
            <span class="text-label-medium text-medium-emphasis">{{ unit.label }}</span>
          </li>
        </ul>
      </v-card>
    </v-col>
  </v-row>

  <v-row v-else justify="center" class="mb-12">
    <v-col cols="12" sm="10" md="8" lg="8">
      <div class="campaign-header mb-8">
        <v-sheet class="icon-badge mx-auto mb-5" rounded="xl" color="primary-lighten-5" width="72" height="72">
          <v-icon icon="mdi-fire" size="36" color="primary" />
        </v-sheet>

        <h2 class="campaign-title text-center mb-3">Bienvenue sur Céleste 1.0</h2>

        <p class="campaign-desc text-center text-medium-emphasis text-body-large">
          Céleste simplifie les remplacements et les permutations de vacations entre contrôleurs. Vos dons financent ce
          qui le fait tourner : le serveur et la base de données, le nom de domaine, l’envoi des e-mails et les outils
          de développement. Chaque contribution, quel que soit son montant, aide à garder le service en ligne.
        </p>

        

        <div class="d-flex justify-center mt-2">
          <v-btn
            to="/information/financement"
            variant="text"
            color="primary"
            append-icon="mdi-arrow-right"
          >
            Voir le financement de Céleste
          </v-btn>
        </div>
      </div>

      <v-card class="mb-4 main-card" variant="outlined">
        <v-card-text class="pa-5">
          <div class="d-flex align-end justify-space-between mb-3">
            <div>
              <span class="text-headline-small font-weight-medium">
                {{ formatCurrency(raised) }}
              </span>
              <v-chip
                v-if="isOverGoal"
                rounded="lg"
                size="x-small"
                color="onBackground"
                variant="tonal"
                class="ml-2 mb-1"
              >
                objectif atteint !
              </v-chip>
            </div>
            <span class="text-body-small font-weight-medium" :class="isOverGoal ? 'text-onBackground' : 'text-primary'">
              {{ progressPercent }}%
            </span>
          </div>

          <!-- Custom overflow progress bar -->
          <div ref="barWrap" class="progress-wrap mb-1">
            <div class="progress-track">
              <div
                class="progress-fill"
                :class="{ 'progress-fill--over': isOverGoal }"
                :style="{ width: barFillWidth }"
              />
              <div
                v-if="isOverGoal"
                class="progress-fill progress-fill--overflow"
                :style="{ width: overflowFillWidth }"
              />
            </div>

            <div class="goal-marker" :style="{ left: goalMarkerLeft }">
              <div class="goal-marker__line" />
              <span class="goal-marker__label">{{ formatCurrency(goal) }}</span>
            </div>
          </div>

          <div class="d-flex align-center ga-4 flex-wrap mt-3">
            <div class="d-flex align-center ga-1">
              <v-icon icon="mdi-clock-outline" size="14" color="primary" />
              <span class="text-body-small text-medium-emphasis">{{ deadlineLabel }}</span>
            </div>
            <div class="d-flex align-center ga-1">
              <v-icon icon="mdi-account-group-outline" size="14" color="primary" />
              <span class="text-body-small text-medium-emphasis">{{ donorsLabel }}</span>
            </div>
          </div>

          <!-- Où va l'argent : les deux teintes sont celles de la barre (jusqu'à l'objectif, puis au-delà) -->
          <div class="allocation-wrap mt-4">
            <ul class="allocation">
              <li class="allocation__item">
                <v-icon icon="mdi-server-network" size="16" class="allocation__icon" />
                <span class="allocation__text"
                  ><strong>Jusqu'à {{ formatCurrency(goal) }}</strong> : faire tourner Céleste (serveur, domaine,
                  e-mails) pendant 1 à 2 ans</span
                >
              </li>
              <li class="allocation__item allocation__item--personal">
                <v-icon icon="mdi-coffee" size="16" class="allocation__icon" />
                <span class="allocation__text"
                  ><strong>Au-delà</strong> : un coup de pouce, de quoi payer un café ou mettre à jour ma station de
                  travail</span
                >
              </li>
            </ul>
            <UndrawDrinkCoffee class="art-illustration art-illustration--static allocation__art" />
          </div>
          <div class="d-flex justify-center mt-2">
        
          <p class="campaign-desc text-center text-disabled text-body-small">
            <strong>Un don n'est absolument pas obligatoire</strong> et aucun montant n'est attendu : Céleste reste
            accessible à tous, que vous donniez ou non.
          </p>
            </div>
        </v-card-text>
      </v-card>

      <p class="section-label text-label-medium text-medium-emphasis mb-2 px-1">Coordonnées</p>

      <div class="d-flex flex-column ga-2 mb-4">
        <v-card
          v-for="item in paymentItems"
          :key="item.id"
          variant="outlined"
          class="copy-card"
          ripple
          @click="copyValue(item)"
        >
          <v-card-text class="pa-4">
            <div class="d-flex align-center ga-3">
              <v-sheet
                :color="item.iconBg"
                rounded="lg"
                width="40"
                height="40"
                class="d-flex align-center justify-center flex-shrink-0"
              >
                <v-icon :icon="item.icon" :color="item.iconColor" size="20" />
              </v-sheet>

              <div class="flex-grow-1 min-width-0">
                <p class="text-body-small text-medium-emphasis mb-0">
                  {{ item.label }}
                </p>
                <p class="copy-value text-body-medium font-weight-medium mb-0">
                  {{ item.value }}
                </p>
              </div>

              <v-btn
                icon
                variant="tonal"
                size="small"
                rounded="lg"
                :color="copiedId === item.id ? 'secondary' : 'default'"
                @click.stop="copyValue(item)"
              >
                <v-icon :icon="copiedId === item.id ? 'mdi-check' : 'mdi-content-copy'" size="16" />
              </v-btn>
            </div>
          </v-card-text>
        </v-card>
      </div>
    </v-col>
  </v-row>
</template>

<script setup lang="ts">
// Titre de la carte : la police n'est chargée qu'avec cette carte
import '@fontsource/dm-serif-display/latin-400.css';
import { Temporal } from 'temporal-polyfill';

// La campagne commence au début de ce jour, en UTC : avant, la carte ne montre que le compte à rebours
const CAMPAIGN_START = Temporal.PlainDate.from('2027-01-01');
const startMs = CAMPAIGN_START.toZonedDateTime('UTC').epochMilliseconds;
const startLabel = CAMPAIGN_START.toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(
  /^1 /,
  '1er ',
);

const now = ref(Date.now());
const started = computed(() => now.value >= startMs);
let ticker = null;
onMounted(() => {
  // Plus rien à décompter une fois la campagne commencée
  if (started.value) return;
  ticker = setInterval(() => {
    now.value = Date.now();
    if (started.value) clearInterval(ticker);
  }, 1000);
});
onBeforeUnmount(() => clearInterval(ticker));

const countdownUnits = computed(() => {
  const left = Math.max(0, startMs - now.value);
  const totalSeconds = Math.floor(left / 1000);
  const pad = (value) => String(value).padStart(2, '0');
  return [
    { label: 'jours', value: Math.floor(totalSeconds / 86400) },
    { label: 'heures', value: pad(Math.floor((totalSeconds % 86400) / 3600)) },
    { label: 'minutes', value: pad(Math.floor((totalSeconds % 3600) / 60)) },
    { label: 'secondes', value: pad(totalSeconds % 60) },
  ];
});
// Lu une fois par les lecteurs d'écran, sans annoncer chaque seconde
const countdownLabel = computed(() => {
  const [days, hours, minutes] = countdownUnits.value;
  return `Prochaine campagne de financement dans ${days.value} jours, ${Number(hours.value)} heures et ${Number(minutes.value)} minutes`;
});

// La campagne s'arrête au début de ce jour, en UTC
const CAMPAIGN_END = Temporal.PlainDate.from('2027-02-01');

const daysLeft = Temporal.Now.plainDateISO('UTC').until(CAMPAIGN_END, { largestUnit: 'days' }).days;
const endLabel = CAMPAIGN_END.toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(
  /^1 /,
  '1er ',
);
const deadlineLabel =
  daysLeft > 1
    ? `${daysLeft} jours restants, jusqu'au ${endLabel}`
    : daysLeft === 1
      ? 'Dernier jour de la campagne'
      : `Campagne terminée le ${endLabel}`;

const raised = ref(0);
const goal = 450;
const donors = ref(0);
const donorsLabel = computed(() => {
  if (!donors.value) return 'Soyez le premier à participer';
  return donors.value === 1 ? '1 donateur' : `${donors.value} donateurs`;
});
const snack = ref(false);
const snackText = ref('');
const copiedId = ref<string | null>(null);
const barWrap = ref<HTMLElement | null>(null);

const OVERFLOW_MAX = 1.5;

const progressPercent = computed(() => Math.round((raised.value / goal) * 100));
const isOverGoal = computed(() => raised.value > goal);

const barFillWidth = computed(() => (isOverGoal.value ? '100%' : `${Math.min((raised.value / goal) * 100, 100)}%`));

const overflowFillWidth = computed(() => {
  if (!isOverGoal.value) return '0%';
  const overRatio = (raised.value - goal) / (goal * (OVERFLOW_MAX - 1));
  return `${Math.min(overRatio * 100, 100)}%`;
});

const goalMarkerLeft = computed(() => {
  if (!isOverGoal.value) return '100%';
  const overRatio = Math.min((raised.value - goal) / (goal * (OVERFLOW_MAX - 1)), 1);
  const markerPct = 100 - overRatio * (100 - 100 / OVERFLOW_MAX);
  return `${markerPct}%`;
});

interface PaymentItem {
  id: string;
  label: string;
  value: string;
  icon: string;
  iconBg: string;
  iconColor: string;
  secondaryMsg: string;
}

const paymentItems: PaymentItem[] = [
  {
    id: 'iban',
    label: 'Virement · IBAN',
    value: 'FR76 1820 6004 7065 1279 8359 886',
    icon: 'mdi-credit-card-outline',
    iconBg: 'blue-lighten-5',
    iconColor: 'blue-darken-2',
    secondaryMsg: 'IBAN copié !',
  },
  {
    id: 'phone',
    label: 'Don par Lydia / WERO',
    value: '+33 6 69 16 13 74',
    icon: 'mdi-phone-outline',
    iconBg: 'green-lighten-5',
    iconColor: 'green-darken-2',
    secondaryMsg: 'Numéro copié !',
  },
];

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(amount);
}

async function copyValue(item: PaymentItem) {
  try {
    await navigator.clipboard.writeText(item.value);
  } catch {
    const el = document.createElement('textarea');
    el.value = item.value;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
  }

  copiedId.value = item.id;
  snackText.value = item.secondaryMsg;
  snack.value = true;

  setTimeout(() => {
    copiedId.value = null;
  }, 2000);
}
</script>

<style scoped>
.campaign-title {
  font-family: 'DM Serif Display', Georgia, serif;
  font-size: clamp(22px, 4vw, 30px);
  font-weight: 400;
  font-style: italic;
  line-height: 1.2;
  color: rgb(var(--v-theme-onSurface));
}

.countdown-card {
  border: 1px solid rgba(var(--v-theme-primary), 0.3) !important;
}

.countdown {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.countdown__unit {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 12px 4px;
  border-radius: 16px;
  background: rgba(var(--v-theme-primary), 0.1);
}

.countdown__value {
  font-family: 'DM Serif Display', Georgia, serif;
  font-size: clamp(26px, 6vw, 40px);
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.campaign-desc {
  max-width: 800px;
  margin: 0 auto;
}

.icon-badge {
  display: flex;
  align-items: center;
  justify-content: center;
}

.section-label {
  letter-spacing: 0.08em;
  font-size: 11px;
}

.main-card {
  border: 1px solid rgba(var(--v-theme-primary), 0.3) !important;
}

.copy-card {
  border: 1px solid rgba(var(--v-theme-primary), 0.1) !important;
  cursor: pointer;
  transition: opacity 0.15s;
}

@media (hover: hover) {
  .copy-card:hover {
    opacity: 0.85;
  }
}

.copy-value {
  font-family: monospace;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.min-width-0 {
  min-width: 0;
}

/* Répartition des dons : chaque ligne reprend la teinte de sa part de la barre */
.allocation-wrap {
  display: flex;
  align-items: center;
  gap: 16px;
}

.allocation {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.allocation__art {
  flex-shrink: 0;
  width: 88px;
  height: auto;
}

@media (max-width: 420px) {
  .allocation__art {
    display: none;
  }
}

.allocation__item {
  --allocation-accent: var(--v-theme-primary);
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
  padding: 8px 14px;
  border-radius: 10px;
  background: rgba(var(--allocation-accent), 0.12);
}

.allocation__item--personal {
  --allocation-accent: var(--v-theme-secondary);
  background: rgba(var(--allocation-accent), 0.2);
}

.allocation__icon {
  flex-shrink: 0;
}

.allocation__text {
  font-size: 0.75rem;
  line-height: 1.25;
}

.progress-wrap {
  position: relative;
  padding-bottom: 20px;
}

.progress-track {
  position: relative;
  height: 10px;
  border-radius: 99px;
  background: rgba(var(--v-theme-onSurface), 0.08);
  overflow: hidden;
}

.progress-fill {
  position: absolute;
  inset: 0;
  width: 0;
  border-radius: 99px;
  background: rgb(var(--v-theme-primary));
  transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.progress-fill--over {
  opacity: 0.45;
}

.progress-fill--overflow {
  background: rgb(var(--v-theme-secondary));
  opacity: 1;
}

.goal-marker {
  position: absolute;
  bottom: 0;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
  transition: left 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.goal-marker__line {
  width: 1.5px;
  height: 14px;
  background: rgba(var(--v-theme-onSurface), 0.35);
  border-radius: 1px;
  margin-bottom: 2px;
}

.goal-marker__label {
  font-size: 10px;
  font-weight: 500;
  color: rgba(var(--v-theme-onSurface), 0.5);
  white-space: nowrap;
  letter-spacing: 0.02em;
}
</style>
