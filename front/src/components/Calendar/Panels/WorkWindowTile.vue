<template>
  <div class="work-window">
    <!-- En-tête (bureau seulement) : bouton à bascule MD3 expressif qui entre dans le mode « fenêtre » (un jour touché ouvre sa
         fenêtre de 7 jours) et en sort pour revenir au choix d'un jour. Rond au repos ; activé il devient un carré arrondi,
         change de couleur et d'icône. `aria-expanded` / `aria-controls` le relient à la carte. -->
    <div v-if="!headerless" class="d-flex justify-space-between align-center" :class="{ 'mb-2': active }">
      <span class="text-title-medium font-weight-medium">Fenêtre de 7 jours</span>
      <v-icon-btn
        v-model:active="active"
        size="default"
        color="secondary"
        active-color="error"
        :rounded="active ? '24' : '16'"
        base-variant="flat"
        active-variant="flat"
        icon="mdi-calendar-week-outline"
        active-icon="mdi-calendar-remove-outline"
        :aria-label="active ? 'Quitter le mode fenêtre de 7 jours' : 'Choisir une fenêtre de 7 jours'"
        :aria-expanded="active"
        aria-controls="work-window-card"
      />
    </div>

    <p v-if="!headerless && active && !windowStart" class="text-body-medium text-medium-emphasis mb-0">
      Touchez un jour du calendrier pour afficher sa fenêtre de 7 jours.
    </p>

    <v-expand-transition>
      <v-card
        v-if="windowStart"
        v-show="headerless || active"
        id="work-window-card"
        elevation="0"
        color="surfaceContainer"
        class="work-tile pa-6"
      >
        <!-- En-tête : la période de 7 jours et de quoi la faire glisser jour par jour. Étiquette et titre des cartes du tableau de bord -->
        <div class="d-flex align-start justify-space-between ga-2 mb-4">
          <div class="d-flex flex-column">
            <span class="text-title-small text-primary">Fenêtre de 7 jours</span>
            <span class="text-title-medium font-weight-bold">{{ rangeLabel }}</span>
          </div>
          <div class="d-flex align-center">
            <v-btn
              icon="mdi-chevron-left"
              variant="text"
              size="small"
              aria-label="Fenêtre commençant un jour plus tôt"
              :disabled="controlsDisabled || !previousStart"
              @click="emit('update:windowStart', previousStart)"
            />
            <v-btn
              icon="mdi-chevron-right"
              variant="text"
              size="small"
              aria-label="Fenêtre commençant un jour plus tard"
              :disabled="controlsDisabled || !nextStart"
              @click="emit('update:windowStart', nextStart)"
            />
          </div>
        </div>

        <p v-if="!current" class="text-body-medium text-medium-emphasis mb-0">
          Cette fenêtre déborde du mois affiché : changez de mois ou déplacez-la.
        </p>

        <template v-else>
          <v-alert
            v-if="current.incomplete"
            type="warning"
            density="compact"
            rounded="lg"
            icon="mdi-alert"
            class="mb-3"
          >
            Un jour de cette période porte deux vacations : le travail peut être sous-estimé et le repos surestimé.
          </v-alert>

          <!-- Verdict en une ligne : jamais la couleur seule, toujours une icône et un texte -->
          <div class="verdict mb-4" :class="allOk ? 'verdict--ok' : 'verdict--ko'" role="status">
            <v-icon size="18">{{ allOk ? 'mdi-check-circle-outline' : 'mdi-alert-circle-outline' }}</v-icon>
            <span class="text-body-medium font-weight-medium">{{ verdictText }}</span>
          </div>

          <!-- Travail cumulé : le plein est la limite de 48 h -->
          <div class="mb-4">
            <div class="d-flex justify-space-between align-baseline">
              <span class="text-body-medium">Travail</span>
              <span class="text-body-medium font-weight-medium tabular"
                >{{ formatHours(current.workMinutes) }}
                <span class="text-medium-emphasis">/ {{ formatHours(limits.maxWeeklyWorkMinutes) }}</span></span
              >
            </div>
            <v-progress-linear
              :model-value="workPercent"
              :color="current.workOk ? 'primary' : 'error'"
              height="10"
              rounded
              bg-color="onSurface"
              bg-opacity="0.12"
              :aria-label="`Travail : ${formatHours(current.workMinutes)} sur ${formatHours(limits.maxWeeklyWorkMinutes)}`"
            />
            <span class="text-body-small" :class="current.workOk ? 'text-medium-emphasis' : 'text-error'">
              {{ workCaption }}
            </span>
          </div>

          <!-- Plus long repos continu : le plein est le minimum de 35 h -->
          <div class="mb-4">
            <div class="d-flex justify-space-between align-baseline">
              <span class="text-body-medium">Plus long repos continu</span>
              <span class="text-body-medium font-weight-medium tabular"
                >{{ formatHours(current.longestRestMinutes) }}
                <span class="text-medium-emphasis">/ {{ formatHours(limits.weeklyRestMinutes) }} min.</span></span
              >
            </div>
            <v-progress-linear
              :model-value="restPercent"
              :color="current.restOk ? 'primary' : 'error'"
              height="10"
              rounded
              bg-color="onSurface"
              bg-opacity="0.12"
              :aria-label="`Repos continu : ${formatHours(current.longestRestMinutes)}, minimum ${formatHours(limits.weeklyRestMinutes)}`"
            />
            <span class="text-body-small" :class="current.restOk ? 'text-medium-emphasis' : 'text-error'">
              {{ restCaption }}
            </span>
          </div>

          <!-- Une barre par jour : la répartition de la charge, pas seulement son total. Dessous, la vacation (ou l'icône de
               l'affectation) comme dans le calendrier, puis le jour de la semaine -->
          <div class="days" role="img" :aria-label="`Temps travaillé par jour : ${daysSummary}`">
            <div v-for="day in windowDays" :key="day.date" class="day-col" :class="day.kindClass" :title="day.title">
              <span class="day-bar-value tabular">{{
                day.workedMinutes ? formatHours(day.workedMinutes).replace(' h ', 'h').replace(' h', 'h') : ''
              }}</span>
              <span
                class="day-bar"
                :style="{ height: `${day.height}px` }"
                :class="{ 'day-bar--empty': !day.workedMinutes }"
              />
              <span class="day-legend" :class="dayPresenceClasses(day.presence)">
                <v-icon v-if="day.icon" :icon="day.icon" size="14" class="day-icon" />
                <template v-else>{{ day.name }}</template>
              </span>
              <span class="day-weekday">{{ day.letter }}</span>
            </div>
          </div>
        </template>
      </v-card>
    </v-expand-transition>
  </div>
</template>

<script setup>
import { Temporal } from 'temporal-polyfill';
import { formatDayRange, formatDayWith } from '@/utils/formatDay';
import { formatHours, windowStartingAt } from '@/utils/workWindows';
import { useShifts } from '@/queries/planning';
import { DAY_KIND_LABELS, dayKindClass, dayKindOfEntry, dayPresenceClasses } from '@/utils/dayStyle';
import { entryTypeOf } from '@/utils/entryIcons';
import { getDisplayShiftName } from '@/utils/getEffectiveShiftTimes';

/**
 * Tuile « Fenêtre de 7 jours » : travail cumulé et plus long repos d'une période de 7 jours qui commence au jour choisi,
 * comparés aux seuils du serveur (48 h de travail au plus, 35 h de repos continu au moins), et temps travaillé de chaque jour.
 */
const props = defineProps({
  /** Premier jour de la fenêtre (YYYY-MM-DD) ; `null` tant qu'aucun jour n'est choisi */
  windowStart: { type: String, default: null },
  /** Sans en-tête (feuille du bas, mobile) : la carte est toujours affichée et le mode se pilote ailleurs */
  headerless: { type: Boolean, default: false },
  /** Périodes de 7 jours renvoyées par le serveur */
  windows: { type: Array, required: true },
  /** Résultat du serveur par jour, indexé par date */
  daysByDate: { type: Object, required: true },
  /** Seuils appliqués par le serveur */
  limits: { type: Object, required: true },
  /** Fenêtre figée : les flèches qui la font glisser restent visibles mais inactives (tableau de bord) */
  controlsDisabled: { type: Boolean, default: false },
});
const emit = defineEmits(['update:windowStart']);

/** Mode « fenêtre » actif : le bouton de l'en-tête l'active et le désactive (la carte n'est visible que dans ce mode) */
const active = defineModel('active', { type: Boolean, default: false });

const LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const BAR_MAX_HEIGHT = 44;
const BAR_SCALE_MINUTES = 12 * 60; // une barre pleine = 12 h

const end = computed(() => Temporal.PlainDate.from(props.windowStart).add({ days: 6 }).toString());
const rangeLabel = computed(() => formatDayRange(props.windowStart, end.value));
const current = computed(() => windowStartingAt(props.windows, props.windowStart) ?? null);

// On ne fait glisser la fenêtre que sur celles que le serveur a calculées
const neighbour = (offset) => {
  const start = Temporal.PlainDate.from(props.windowStart).add({ days: offset }).toString();
  return windowStartingAt(props.windows, start) ? start : null;
};
const previousStart = computed(() => neighbour(-1));
const nextStart = computed(() => neighbour(1));

const allOk = computed(() => current.value?.workOk && current.value?.restOk);
const verdictText = computed(() => {
  if (allOk.value) return 'Dans les limites';
  if (!current.value.workOk && !current.value.restOk) return 'Trop de travail et repos insuffisant';
  return current.value.workOk ? 'Repos continu insuffisant' : 'Trop de travail sur 7 jours';
});

const percent = (value, max) => Math.min(100, Math.max(0, (value / max) * 100));
const workPercent = computed(() => percent(current.value.workMinutes, props.limits.maxWeeklyWorkMinutes));
const restPercent = computed(() => percent(current.value.longestRestMinutes, props.limits.weeklyRestMinutes));

const workCaption = computed(() => {
  const gap = props.limits.maxWeeklyWorkMinutes - current.value.workMinutes;
  return gap >= 0 ? `Il reste ${formatHours(gap)}` : `Dépassement de ${formatHours(-gap)}`;
});
const restCaption = computed(() => {
  const gap = current.value.longestRestMinutes - props.limits.weeklyRestMinutes;
  const margin = gap >= 0 ? `Marge de ${formatHours(gap)}` : `Il manque ${formatHours(-gap)}`;
  const moment = current.value.longestRestFrom
    ? ` · ${momentLabel(current.value.longestRestFrom)} → ${momentLabel(current.value.longestRestTo)}`
    : '';
  return margin + moment;
});

const momentLabel = (value) => {
  const moment = Temporal.PlainDateTime.from(value);
  const day = moment.toPlainDate().toLocaleString('fr-FR', { weekday: 'short' });
  return `${day} ${String(moment.hour).padStart(2, '0')}:${String(moment.minute).padStart(2, '0')}`;
};

// Barres de la couleur du jour, comme le calendrier : vacation (primaire), VIC (secondaire), congé, autre affectation. Un jour
// que la store des vacations n'a pas chargé (hors du mois affiché) garde la couleur de la vacation.
const { shiftsByDay } = useShifts();

// Ce que le jour porte : l'affectation (son icône) ou le nom de la vacation, sans les jours de repos, que le calendrier ne nomme pas
// non plus. Un jour que la store des vacations n'a pas chargé prend ce que dit le contrôle du temps de travail.
const legendOf = (entry, worked) => {
  const assignment = entryTypeOf(entry ? entry.type : worked?.name);
  if (assignment) return { icon: assignment.icon, name: assignment.label };
  if (!entry) return { icon: null, name: worked?.name ?? '' };
  const shift = entry.shiftData?.shift ?? entry.substitution?.gave?.shift;
  return { icon: null, name: shift?.type === 'rest' ? '' : getDisplayShiftName(entry) };
};

const windowDays = computed(() =>
  Array.from({ length: 7 }, (_, index) => {
    const date = Temporal.PlainDate.from(props.windowStart).add({ days: index });
    const workedMinutes = props.daysByDate[date.toString()]?.workedMinutes ?? 0;
    const entry = shiftsByDay.value.get(date.toString());
    const kind = dayKindOfEntry(entry) ?? 'work';
    const legend = legendOf(entry, props.daysByDate[date.toString()]?.shifts?.[0]);
    return {
      ...legend,
      presence: entry?.presence ?? 'present',
      date: date.toString(),
      letter: LETTERS[date.dayOfWeek - 1],
      workedMinutes,
      kindClass: dayKindClass(kind),
      title: `${formatDayWith(date, { weekday: 'short', day: 'numeric', month: 'short' })} : ${legend.name ? `${legend.name}, ` : ''}${formatHours(workedMinutes)}${workedMinutes ? ` (${DAY_KIND_LABELS[kind] ?? kind})` : ''}`,
      height: Math.max(3, Math.round((percent(workedMinutes, BAR_SCALE_MINUTES) * BAR_MAX_HEIGHT) / 100)),
    };
  }),
);
const daysSummary = computed(() => windowDays.value.map((day) => day.title).join(', '));
</script>

<style scoped>
.tabular {
  font-variant-numeric: tabular-nums;
}

/* Verdict : icône + texte, sur les conteneurs Material 3 du thème (jamais la teinte seule) */
.verdict {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 16px;
}

.verdict--ok {
  background: rgb(var(--v-theme-primaryContainer));
  color: rgb(var(--v-theme-onPrimaryContainer));
}

.verdict--ko {
  background: rgb(var(--v-theme-errorContainer));
  color: rgb(var(--v-theme-onErrorContainer));
}

.days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
  align-items: end;
}

.day-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
  min-width: 0;
}

.day-bar {
  width: 100%;
  max-width: 22px;
  border-radius: 4px 4px 2px 2px;
  /* --tile-accent vient de la classe du jour (day--work, day--vic, day--leave, day--entry : styles/day.css) */
  background: var(--tile-accent, rgb(var(--v-theme-primary)));
}

.day-bar--empty {
  background: color-mix(in srgb, rgb(var(--v-theme-onSurface)) 14%, transparent);
}

.day-bar-value {
  font-size: 10px;
  line-height: 1;
  min-height: 10px;
  color: color-mix(in srgb, rgb(var(--v-theme-onSurface)) 70%, transparent);
}

/* Légende : hauteur fixe, pour que les barres restent alignées les jours sans vacation */
.day-legend {
  display: flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  height: 16px;
  margin-top: 2px;
  overflow: hidden;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
}

.day-weekday {
  font-size: 9px;
  line-height: 1;
  color: color-mix(in srgb, rgb(var(--v-theme-onSurface)) 40%, transparent);
}
</style>
