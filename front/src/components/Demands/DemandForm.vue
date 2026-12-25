<template>
  <!-- Pendant l'envoi, la fenêtre ne se ferme pas : le résultat serait perdu -->
  <GenericDialog
    ref="dialogFrame"
    v-model="modelValue"
    :title="dialogTitle"
    max-width="600px"
    :persistent="phase === 'publishing'"
    :show-close-button="phase !== 'publishing'"
    @close="closeDialog"
  >
    <template #actions> </template>

    <template #content>
      <DemandPublishStage v-if="phase !== 'edit'" :phase="phase" :summary="publishedSummary" :error="publishError" />
      <v-window v-else v-model="currentWindow" class="pt-1 pa-0" height="100">
        <v-window-item :value="0">
          <div class="d-flex align-center text-primary justify-end mb-2 mx-2">
            <span class="text-body-medium font-weight-bold">{{ formattedDate }}</span>
          </div>

          <div class="my-10 mt-3 rounded-xl bg-raised pa-4 px-4 position-relative d-flex flex-column ga-4">
            <div class="d-flex align-center pl-2 ga-3">
              <div class="pb-0 mb-0">
                <span class="text-display-medium font-weight-medium position-relative" style="top: 2px">{{
                  shiftName
                }}</span>
              </div>
              <div class="d-flex align-start flex-column justify-space-between">
                <div>
                  <span class="text-body-small font-weight-bold">
                    {{ displayShiftHours.startTime }} - {{ displayShiftHours.endTime }}
                  </span>
                  <span
                    v-if="displayShiftEndsNextDay"
                    class="text-body-small font-weight-bold opacity-50 ml-1 position-relative"
                    style="font-size: 10px !important; top: -2px"
                    >+1</span
                  >
                </div>
                <div
                  v-if="selectedShift?.teamObject?.name"
                  class="py-0 text-body-small opacity-70"
                  style="margin-top: -8px; font-size: 11px !important"
                >
                  Dans l'équipe {{ selectedShift?.teamObject?.name }}
                </div>
              </div>
            </div>

            <div v-if="hasVariations" class="flex-shrink-1 pl-2 text-medium-emphasis">
              <span class="text-body-small mb-2">
                <v-icon start icon="mdi-information-outline" size="small" />
                Choisissez une variante pour préciser l'horaire de la vacation que vous cédez (optionnel). Elle n'influe
                pas sur la compatibilité des permutations proposées. {{ preselectedVariantHint }}
              </span>
            </div>

            <!-- Sélecteur de vacation élémentaire -->
            <div class="mt-4 d-flex align-center justify-space-between align-self-end">
              <div class="d-flex align-center ga-2 chips-container">
                <div class="d-flex align-center chips-container-alt">
                  <v-btn
                    v-for="v in selectedShift?.shift?.variations"
                    :key="v._id"
                    icon
                    size="small"
                    variant="flat"
                    :color="isVariationSelected(v) ? 'primary' : 'surfaceContainerHigh'"
                    :class="isVariationSelected(v) ? 'selected' : ''"
                    @click="selectVariation(v)"
                  >
                    {{ v.name }}
                  </v-btn>
                </div>
                <v-scale-transition>
                  <div v-if="selectedVariant">
                    <v-btn color="transparent" flat size="small" icon @click="selectVariation(null)">
                      <v-icon>mdi-refresh</v-icon>
                    </v-btn>
                  </div>
                </v-scale-transition>
              </div>
            </div>
          </div>

          <div>
            <v-card-title class="pa-0 ma-0 text-title-small">Permutations acceptées </v-card-title>
            <v-card-subtitle class="pa-0 ma-0 mb-8 text-body-small"
              >Sélectionnez les vacations acceptées
            </v-card-subtitle>

            <div>
              <div v-if="loadingRotations" class="switch-grid ga-2">
                <v-skeleton-loader v-for="n in 6" :key="n" elevation="0" flat height="84" />
              </div>

              <v-alert v-else-if="rotationDays.length === 0" type="info" rounded="lg" density="compact">
                Aucun tour de service actif à cette date.
              </v-alert>

              <!-- Un jour du tour de service actif à la date demandée par tuile : vacation, horaires, compatibilité -->
              <div v-else class="switch-grid ga-2" role="group" aria-label="Permutations acceptées">
                <div v-for="day in rotationDays" :key="day._id" class="switch-cell">
                  <button
                    type="button"
                    class="tile switch-tile"
                    :class="{ 'switch-tile--incompatible': !day.compatible }"
                    :aria-pressed="acceptedSwitches.includes(day._id)"
                    @click="toggleSwitch(day._id)"
                  >
                    <span class="switch-tile__name font-weight-bold">{{ day.name }}</span>
                    <span class="switch-tile__hours opacity-70">{{ day.hours }}</span>
                    <!-- Un seul mot : compatible, partiellement compatible ou incompatible ; les motifs sont dans le menu du bouton voisin -->
                    <span class="switch-tile__status d-inline-flex align-center ga-1">
                      <v-icon :icon="day.statusIcon" size="12" />{{ day.statusLabel }}
                    </span>
                    <!-- Variantes : barrées quand la règle de repos ou de charge les refuse (jamais la couleur seule), horaires et motif en infobulle -->
                    <span v-if="day.variations.length" class="switch-tile__variations">
                      <span
                        v-for="variation in day.variations"
                        :key="variation._id"
                        class="switch-tile__variation"
                        :class="{ 'switch-tile__variation--blocked': !variation.compatible }"
                        :title="variation.compatible ? variation.hours : `${variation.hours} · ${variation.reason}`"
                        >{{ variation.name }}</span
                      >
                    </span>
                  </button>

                  <!-- Motifs : petit bouton à côté de la tuile (pas dedans), qui ouvre un menu -->
                  <v-menu v-if="day.details.length" location="bottom end">
                    <template #activator="{ props: menuProps }">
                      <v-btn
                        v-bind="menuProps"
                        class="switch-cell__info"
                        icon="mdi-information-outline"
                        size="x-small"
                        variant="text"
                        density="comfortable"
                        :aria-label="`Motifs pour la vacation ${day.name}`"
                      />
                    </template>
                    <v-card max-width="320" class="pa-3">
                      <p class="text-label-large mb-2">{{ day.name }} · {{ day.statusLabel }}</p>
                      <ul class="switch-reasons text-body-small">
                        <li v-for="detail in day.details" :key="detail.label">
                          <strong>{{ detail.label }}</strong> : {{ detail.reason }}
                        </li>
                      </ul>
                    </v-card>
                  </v-menu>
                </div>
              </div>
            </div>
          </div>
        </v-window-item>

        <v-window-item :value="1">
          <v-progress-circular v-if="loadingRotations" indeterminate color="primary" class="ma-4" />
          <v-alert v-else-if="rotationError" type="error" class="mt-2" rounded="lg">
            {{ rotationError }}
          </v-alert>
          <template v-else>
            <v-form ref="addForm">
              <div>
                <v-textarea
                  v-model="demand.comment"
                  rounded="xl"
                  no-resize
                  label="Commentaire"
                  variant="solo-filled"
                  flat
                  color="surfaceContainer"
                  bg-color="surface"
                />
              </div>

              <div class="mt-8">
                <template v-if="acceptedSwitchesWithPoints.length > 0">
                  <v-card-title class="text-title-large font-weight-medium pa-0 mb-2">Points par vacation</v-card-title>
                  <v-card-subtitle class="text-body-small pa-0 mb-4">
                    Définissez le nombre de points pour chaque permutation sélectionnée
                  </v-card-subtitle>
                </template>
                <template v-else>
                  <v-card-title class="text-title-large font-weight-medium pa-0 mb-2">Points proposés</v-card-title>
                  <v-card-subtitle class="text-body-small pa-0 mb-4">
                    Définissez le nombre de points pour le remplacement
                  </v-card-subtitle>
                </template>
              </div>

              <div v-if="acceptedSwitchesWithPoints.length > 0" class="d-flex flex-column ga-6 my-8">
                <PointsSlider
                  v-for="switchDay in acceptedSwitches"
                  :key="switchDay"
                  v-model="pointsPerSwitch[switchDay]"
                  :label="getSwitchName(switchDay)"
                  icon="mdi-swap-horizontal"
                  :max="MAX_POINTS"
                  size="small"
                />
              </div>

              <div v-if="dialogMode !== 'switch'" class="mt-4">
                <PointsSlider
                  v-model="demand.points"
                  :label="acceptedSwitchesWithPoints.length > 0 ? 'Remplacement' : 'Points'"
                  :max="MAX_POINTS"
                  :reference="defaultPoints"
                />
              </div>
            </v-form>
          </template>
        </v-window-item>

        <!-- Dernière étape : ce qui va être publié -->
        <v-window-item :value="2">
          <!-- Les points : le refus (le bouton de publication est alors inactif), ou le solde prévisionnel, qui n'empêche rien -->
          <v-alert v-if="forecast?.refused" type="error" class="mb-3" rounded="24" title="Pas assez de points">
            Le jour de cette vacation, votre solde sera de {{ forecast.balanceOnDay }} points (transferts en attente
            compris) : cette demande vous ferait passer sous le minimum de {{ forecast.minimum }}.
          </v-alert>
          <v-alert
            v-else-if="forecast?.atRisk"
            type="warning"
            class="mb-3"
            rounded="24"
            title="Solde prévisionnel insuffisant"
          >
            <!-- Le texte dans la couleur du texte : celle de l’avertissement se lit mal sur son fond, en thème clair -->
            <span class="text-onSurface">
              Votre solde pourrait descendre à {{ forecast.lowest }} points, sous le minimum de {{ forecast.minimum }},
              en comptant {{ forecastDetail }}. Un transfert qui passerait sous le minimum est annulé : les points ne
              seraient pas versés.
            </span>
          </v-alert>
          <DemandSummary :summary="summary" />
        </v-window-item>
      </v-window>
    </template>

    <!-- Les boutons sont dans le v-card-actions de GenericDialog : taille et style par défaut de plugins/vuetify.js -->
    <!-- La rangée reste en place (vide) pendant l'envoi : la fenêtre ne change pas de hauteur à l'arrivée du résultat -->
    <template #footer>
      <v-btn v-if="phase === 'published'" block size="default" color="primary" variant="flat" @click="closeDialog">
        Fermer
      </v-btn>
      <template v-else-if="phase === 'failed'">
        <v-btn size="default" variant="text" @click="closeDialog">Fermer</v-btn>
        <v-btn size="default" class="flex-grow-1" color="primary" variant="flat" @click="phase = 'edit'">
          Revenir au récapitulatif
        </v-btn>
      </template>
      <template v-else-if="phase === 'edit'">
        <template v-if="currentWindow === 0">
          <v-spacer />
          <v-btn variant="text" :disabled="isNextButtonDisabled" @click="currentWindow = 1"> Suivant </v-btn>
        </template>
        <template v-else-if="currentWindow === 1">
          <v-btn variant="text" color="onBackground" @click="currentWindow = 0"> Retour </v-btn>
          <v-btn variant="text" :disabled="!canPublish" @click="currentWindow = 2"> Suivant </v-btn>
        </template>
        <template v-else>
          <v-btn size="default" variant="text" color="onBackground" @click="currentWindow = 1"> Retour </v-btn>
          <v-btn
            size="default"
            class="flex-grow-1"
            color="primary"
            variant="flat"
            prepend-icon="mdi-send"
            :disabled="!canPublish || loadingForecast || Boolean(forecast?.refused)"
            @click="submit"
          >
            Publier la demande
          </v-btn>
        </template>
      </template>
    </template>
  </GenericDialog>

  <ConfirmationDialog
    v-model="showConfirmationDialog"
    :title="'Nombre de points'"
    :text="'Êtes-vous sûr de vouloir poster une demande avec 0 point ?'"
    :confirm-text="'Poster quand même'"
    @confirm="confirmSubmit"
  />
</template>

<script setup>
import { useDayFormat } from '@/composables/useDayFormat.js';
import { toDateKey } from '@/utils/dateKey';
import { demandService } from '@/services/demandService';
import { useDemandActions, usePointsForecast } from '@/queries/demands';
import { DEFAULT_SHIFT_POINTS, MAX_SHIFT_POINTS } from '@/config/limits';
import { sameId } from '@/utils/ids';

/** Durée minimale de l'animation de publication : le résultat s'affiche quand elle est finie ET que le serveur a répondu */
const PUBLISH_ANIMATION_MS = 2600;

const modelValue = defineModel({ type: Boolean, required: true });

const props = defineProps({
  dialogMode: { type: String, required: true },
  date: { type: String, default: null },
  selectedShift: { type: Object, default: null },
});

// `published` : le serveur a enregistré la demande ; la fenêtre reste ouverte jusqu'à ce que l'utilisateur la ferme
const emit = defineEmits(['published', 'update:date']);

const { fullDay } = useDayFormat();
const dialogFrame = ref(null);
const { createDemand } = useDemandActions();

const pointsPerSwitch = ref({});
// Les points réglés pour ce jour sur la page des tours de service (les variantes valent ceux du jour)
const defaultPoints = computed(() => props.selectedShift?.shift?.default?.points ?? DEFAULT_SHIFT_POINTS);
const MAX_POINTS = MAX_SHIFT_POINTS;
const acceptedSwitches = ref([]);

const acceptedSwitchesWithPoints = computed(() =>
  acceptedSwitches.value.map((dayId) => ({
    shift: dayId,
    points: pointsPerSwitch.value[dayId],
  })),
);

const demand = ref({
  comment: '',
  points: 0,
  acceptedSwitches: [],
});

const compatibleSwitches = ref([]);
const loadingRotations = ref(false);
const rotationError = ref(null);
const localDate = ref('');
const currentWindow = ref(0);
const formValid = ref(false);
const selectedVariant = ref('');
const showConfirmationDialog = ref(false);
const phase = ref('edit'); // 'edit' | 'publishing' | 'published' | 'failed'
const publishError = ref('');
const publishedSummary = ref(null); // le récapitulatif au moment de l'envoi : la relecture du planning ne le change pas

// Computed

const findVariation = (variationId) =>
  props.selectedShift?.shift?.variations?.find((variation) => sameId(variation, variationId));

// La variante du calendrier, si c'en est une de cette vacation (le calendrier porte aussi « vic » et « disp »)
const calendarVariantId = computed(() => findVariation(props.selectedShift?.selectedVariation?._id)?._id ?? '');

// Les horaires de la variante choisie, sinon ceux par défaut de la vacation
const chosenHours = computed(() => findVariation(selectedVariant.value) ?? props.selectedShift?.shift?.default);

const displayShiftHours = computed(() => ({
  startTime: chosenHours.value?.startTime ?? '',
  endTime: chosenHours.value?.endTime ?? '',
}));

const displayShiftEndsNextDay = computed(() => chosenHours.value?.endsNextDay ?? false);

const shiftName = computed(() => props.selectedShift?.shift?.name || 'Aucun shift sélectionné');

const hasVariations = computed(() => props.selectedShift?.shift?.variations?.length > 0);

const formattedDate = computed(() => fullDay(props.date));

const dialogTitle = computed(() =>
  props.dialogMode === 'substitution' ? 'Demander un remplacement' : 'Demande de permutation',
);

const preselectedVariantHint = computed(() =>
  calendarVariantId.value && selectedVariant.value === calendarVariantId.value
    ? 'Variante pré-remplie depuis votre calendrier.'
    : '',
);

// Jours de référence : ceux du tour de service actif à la date demandée, tels que le serveur les a évalués
const hoursOf = (day) => (day.startTime && day.endTime ? `${day.startTime} – ${day.endTime}` : '');

const rotationDays = computed(() =>
  compatibleSwitches.value
    .filter((day) => !sameId(day, props.selectedShift?.shift))
    .map((day) => {
      // Chaque variante de la vacation, évaluée sur ses propres horaires par le serveur
      const variations = (day.variations ?? []).map((variation) => ({
        _id: variation._id,
        name: variation.name,
        hours: hoursOf(variation),
        compatible: variation.compatible,
        reason: describeLimits(variation.limit),
      }));
      // « Partiellement » : compatible aux horaires par défaut, mais au moins une variante est refusée
      const partial = day.compatible && variations.some((variation) => !variation.compatible);
      const status = !day.compatible
        ? { label: 'Incompatible', icon: 'mdi-alert-circle-outline' }
        : partial
          ? { label: 'Partiellement compatible', icon: 'mdi-alert-outline' }
          : { label: 'Compatible', icon: 'mdi-check-circle-outline' };

      return {
        _id: day._id,
        name: day.name,
        hours: hoursOf(day),
        compatible: day.compatible,
        partial,
        statusLabel: status.label,
        statusIcon: status.icon,
        // Les motifs, affichés dans le menu : ceux des horaires par défaut, puis ceux de chaque variante refusée
        details: [
          ...(day.compatible ? [] : [{ label: 'Horaires par défaut', reason: describeLimits(day.limit) }]),
          ...variations
            .filter((variation) => !variation.compatible)
            .map((variation) => ({
              label: `Variante ${variation.name} (${variation.hours})`,
              reason: variation.reason,
            })),
        ],
        variations,
      };
    }),
);

const isNextButtonDisabled = computed(
  () =>
    !localDate.value ||
    !props.selectedShift ||
    (props.dialogMode === 'switch' && acceptedSwitchesWithPoints.value.length === 0),
);

// Methods

const getSwitchName = (dayId) =>
  compatibleSwitches.value.find((day) => sameId(day, dayId))?.name || 'Aucun shift sélectionné';

const isVariationSelected = (variation) => sameId(variation, selectedVariant.value);

const selectVariation = (variation) => {
  selectedVariant.value = variation?._id ?? '';
};

const describeLimits = (limits) =>
  (limits || [])
    .map((reason) => {
      if (reason === 'insufficientRest') return 'Repos <11h après une période de service';
      if (reason === '35limit') return 'Repos consécutifs<35h sur 7 jours glissants';
      if (reason === '48hLimit') return 'Repos <48h sur 7 jours glissants';
      if (reason === 'consecutiveDaysLimit') return 'Plus de 5 jours de travail consécutifs';
      if (reason === 'nightControlRestLimit') return 'Repos <12h après un contrôle de nuit';
      if (reason === 'consecutiveNightLimit') return 'Plus de 2 contrôles de nuit consécutifs';
      if (reason === 'restAfterTwoNightsLimit') return 'Repos <48h après 2 contrôles de nuit consécutifs';
      return reason;
    })
    .join(', ');

const toggleSwitch = (dayId) => {
  acceptedSwitches.value = acceptedSwitches.value.includes(dayId)
    ? acceptedSwitches.value.filter((id) => id !== dayId)
    : [...acceptedSwitches.value, dayId];
};

const fetchCompatibleSwitches = async () => {
  if (!localDate.value) return [];
  return demandService.fetchCompatibleSwitches(toDateKey(localDate.value));
};

const closeDialog = () => {
  modelValue.value = false;
};

const resetForm = () => {
  publication += 1;
  phase.value = 'edit';
  publishError.value = '';
  pointsPerSwitch.value = {};
  currentWindow.value = 0;
  formValid.value = false;
  acceptedSwitches.value = [];
  demand.value = { comment: '', points: 0, acceptedSwitches: [] };
  selectedVariant.value = '';
  localDate.value = '';
};

/** La demande telle que le serveur l'attend */
const buildRequest = () => ({
  posterShift: {
    date: localDate.value,
    shift: props.selectedShift.shift,
    teamId: props.selectedShift.teamObject?._id,
    selectedVariation: selectedVariant.value || null,
  },
  comment: demand.value.comment,
  points: demand.value.points,
  acceptedSwitches: acceptedSwitchesWithPoints.value,
  isTrueSwitch: props.dialogMode === 'switch',
});

// Les points ne sont vérifiés qu'au récapitulatif, quand ils sont réglés (pas à chaque cran d'un curseur)
const { forecast, loading: loadingForecast } = usePointsForecast(() => {
  if (!modelValue.value || currentWindow.value !== 2 || !localDate.value) return null;
  return {
    date: toDateKey(localDate.value),
    // L'option la plus chère, comme le serveur (`demandCost`)
    cost: Math.max(demand.value.points, ...acceptedSwitchesWithPoints.value.map(({ points }) => points)),
  };
});

const forecastDetail = computed(() => {
  const { openDemands, pending } = forecast.value;
  const parts = ['cette demande'];
  if (openDemands.count) {
    parts.push(
      openDemands.count > 1
        ? `vos ${openDemands.count} demandes ouvertes (jusqu’à ${openDemands.points} points)`
        : `votre demande ouverte (jusqu’à ${openDemands.points} points)`,
    );
  }
  if (pending.sent) parts.push(`les points à verser (${pending.sent})`);
  if (pending.received) parts.push(`les points à recevoir (${pending.received})`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} et ${parts.at(-1)}` : parts[0];
});

const canPublish = computed(() => Boolean(formValid.value && props.selectedShift));

// Ce que montre la dernière étape : exactement ce que `buildRequest` envoie
const summary = computed(() => {
  const variation = findVariation(selectedVariant.value);
  const hours = chosenHours.value;
  const isSwitch = props.dialogMode === 'switch';
  const type = isSwitch
    ? { typeLabel: 'Permutation', typeIcon: 'mdi-swap-horizontal' }
    : acceptedSwitches.value.length
      ? { typeLabel: 'Remplacement ou permutation', typeIcon: 'mdi-swap-horizontal' }
      : { typeLabel: 'Remplacement', typeIcon: 'mdi-account-arrow-left-outline' };

  return {
    ...type,
    shiftName: shiftName.value,
    dateLabel: formattedDate.value,
    teamName: props.selectedShift?.teamObject?.name ?? '',
    hours: hours?.startTime ? `${hoursOf(hours)}${hours.endsNextDay ? ' (+1)' : ''}` : '',
    hasVariations: Boolean(hasVariations.value),
    variationName: variation?.name ?? '',
    replacementPoints: isSwitch ? null : demand.value.points,
    switches: acceptedSwitchesWithPoints.value.map(({ shift: dayId, points }) => {
      const day = rotationDays.value.find((candidate) => sameId(candidate, dayId));
      return {
        id: dayId,
        points,
        name: day?.name ?? getSwitchName(dayId),
        hours: day?.hours ?? '',
        compatible: day?.compatible ?? true,
        statusLabel: day?.statusLabel ?? '',
        statusIcon: day?.statusIcon,
      };
    }),
    comment: demand.value.comment.trim(),
  };
});

// Une publication abandonnée (fenêtre fermée par la page) ne doit pas écrire dans le formulaire suivant
let publication = 0;

const publish = async () => {
  if (phase.value === 'publishing') return;
  const current = ++publication;
  const request = buildRequest();
  publishedSummary.value = summary.value;
  publishError.value = '';
  phase.value = 'publishing';

  // Sans animation (« réduire les animations »), rien ne justifie d'attendre
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const animation = new Promise((resolve) => setTimeout(resolve, reducedMotion ? 0 : PUBLISH_ANIMATION_MS));
  const [answer] = await Promise.allSettled([createDemand(request), animation]);
  if (current !== publication) return;

  if (answer.status === 'rejected') {
    console.error('Erreur lors de la création de la demande:', answer.reason);
    publishError.value = answer.reason?.message ?? '';
    phase.value = 'failed';
    return;
  }
  phase.value = 'published';
  emit('published');
};

const isZeroPoints = () =>
  props.dialogMode === 'switch'
    ? acceptedSwitchesWithPoints.value.every((s) => s.points === 0)
    : demand.value.points === 0;

const submit = () => {
  if (isZeroPoints()) {
    showConfirmationDialog.value = true;
    return;
  }

  publish();
};

const confirmSubmit = () => {
  showConfirmationDialog.value = false;
  publish();
};

// Watchers

watch([currentWindow, phase], () => dialogFrame.value?.scrollToTop());

watch(
  [() => demand.value.points, () => localDate.value, () => acceptedSwitchesWithPoints.value],
  () => {
    formValid.value =
      demand.value.points >= 0 &&
      localDate.value !== '' &&
      ((props.dialogMode === 'switch' && acceptedSwitchesWithPoints.value.length > 0) ||
        (props.dialogMode !== 'switch' && demand.value.points >= 0));
  },
  { immediate: true },
);

watch(acceptedSwitches, (newSwitches, oldSwitches) => {
  if (!oldSwitches) return;
  newSwitches
    .filter((dayId) => !oldSwitches.includes(dayId))
    .forEach((dayId) => {
      if (!(dayId in pointsPerSwitch.value)) {
        pointsPerSwitch.value[dayId] = 0;
      }
    });
});

watch(modelValue, async (value) => {
  if (value) {
    localDate.value = props.date;
    selectedVariant.value = calendarVariantId.value;
    demand.value.points = props.dialogMode === 'substitution' ? defaultPoints.value : 0;

    try {
      loadingRotations.value = true;
      rotationError.value = null;
      compatibleSwitches.value = await fetchCompatibleSwitches();
    } catch (error) {
      console.error('Erreur lors du chargement du tour de service:', error);
      rotationError.value = 'Erreur lors du chargement du tour de service. Veuillez réessayer.';
    } finally {
      loadingRotations.value = false;
    }
  } else {
    resetForm();
  }
});

watch(
  () => props.date,
  (newDate) => {
    if (newDate) localDate.value = newDate;
  },
);
</script>

<style scoped>
/* Vuetify n'a pas de classe d-grid */
.switch-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
}

/* Tuile + bouton des motifs, son voisin : le bouton se superpose au coin de la tuile sans être dedans */
.switch-cell {
  position: relative;
  display: flex;
}

.switch-cell > .switch-tile {
  flex: 1;
}

.switch-cell__info {
  position: absolute;
  top: 4px;
  right: 4px;
  opacity: 0.8;
}

/* Tuile sélectionnée : le fond est plein, l'icône prend la couleur « sur accent » de la tuile */
.switch-cell:has(> .switch-tile[aria-pressed='true']) .switch-cell__info {
  color: rgb(var(--v-theme-onPrimary));
}
.switch-cell:has(> .switch-tile--incompatible[aria-pressed='true']) .switch-cell__info {
  color: rgb(var(--v-theme-onError));
}

.switch-reasons {
  margin: 0;
  padding-left: 1.1rem;
}

.switch-tile__name {
  font-size: 18px;
  line-height: 1.1;
}
.switch-tile__hours {
  font-size: 11px;
}
.switch-tile__status {
  font-size: 10px;
  line-height: 1.2;
}

/* Variantes de la vacation : de petites pastilles teintées du texte de la tuile (lisibles sélectionnée ou non) */
.switch-tile__variations {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 2px;
}

.switch-tile__variation {
  padding: 0 6px;
  border-radius: 8px;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.5;
  background: color-mix(in srgb, currentColor 14%, transparent);
}

/* Refusée par une règle de repos ou de charge : barrée et estompée */
.switch-tile__variation--blocked {
  color: rgb(var(--v-theme-error));
  opacity: 0.9;
}

/* Vacation que la règle de repos / de charge interdit : toujours choisissable, mais signalée */
.switch-tile--incompatible {
  --tile-accent: rgb(var(--v-theme-error));
  --tile-on-accent: rgb(var(--v-theme-onError));
}

/* Au repos : texte d'erreur ; sélectionnée, `.tile` met le fond en erreur et le texte en onError (contraste) */
.switch-tile--incompatible:not([aria-pressed='true']) {
  --tile-color: rgb(var(--v-theme-error));
}

.chips-container {
  transition: all 0.5s ease-in-out;
  border-radius: 24px !important;
  padding: 4px;
  overflow-x: auto;
  overflow-y: hidden;
  white-space: nowrap;
  scrollbar-width: none;
}

.chips-container::-webkit-scrollbar {
  display: none;
}

.chips-container-alt {
  display: flex;
  gap: 2px;
  overflow-x: auto;
  overflow-y: hidden;
  transition: all 0.5s ease-in-out;
  white-space: nowrap;
  scrollbar-width: none;
}

.chips-container-alt::-webkit-scrollbar {
  display: none;
}

.chips-container-alt .v-btn {
  border-radius: 8px !important;
  transition:
    border-radius var(--motion-expressive-fast-spatial),
    background-color var(--motion-expressive-fast-effects);
}

.chips-container-alt .v-btn:first-child {
  border-radius: 24px 8px 8px 24px !important;
}

.chips-container-alt .v-btn:nth-child(2) {
  border-radius: 8px !important;
}

.chips-container-alt .v-btn:last-child {
  border-radius: 8px 24px 24px 8px !important;
}

.chips-container-alt .v-btn.selected {
  border-radius: 24px !important;
}
</style>
