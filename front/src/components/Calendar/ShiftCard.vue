<template>
  <div
    class="shift-card rounded-xl pa-4 px-4 position-relative d-flex flex-column justify-space-between"
    :class="dayPresenceClasses(presence)"
  >
    <!-- Deux vacations ce jour-là : la carte ne détaille que la dernière acceptée -->
    <v-alert v-if="conflictText" class="mb-4" type="error" density="compact" rounded="24" icon="mdi-alert">
      {{ conflictText }}
    </v-alert>

    <div class="d-flex justify-space-between align-start">
      <div class="d-flex flex-column ga-2">
        <div v-if="!isBaseShift" class="d-flex align-center ga-1 pa-0">
          <span class="text-body-large font-weight-medium text-disabled">{{ baseShift?.name }}</span>
          <div v-for="(entry, index) in history" :key="index" class="d-flex align-center ga-1">
            <v-icon class="opacity-80" size="x-small" icon="mdi-arrow-right-drop-circle-outline" color="primary" />
            <span
              v-if="['shift', 'substitution'].includes(entry.type)"
              class="text-body-large font-weight-medium"
              :class="index === history.length - 1 ? '' : 'text-disabled'"
            >
              {{ entry.shiftData?.shift?.name || (entry.type === 'substitution' ? 'Remplacé' : '') }}
            </span>
            <v-icon v-else :key="entry?.type" size="16" :class="index === history.length - 1 ? '' : 'text-disabled'">
              {{ typeIcon(entry?.type) }}
            </v-icon>
            <span v-if="entry.wasOverride" class="text-body-small text-disabled">Override</span>
          </div>
        </div>

        <div v-if="!vacation || vacation.type === 'empty'">
          <span class="text-disabled">C'est vide</span>
        </div>
        <div v-else class="d-flex align-center ga-4">
          <span v-if="isShift && !isRestDay" class="text-headline-large font-weight-medium">
            {{ shiftName }}
          </span>

          <div v-else-if="isRestDay" class="pb-0 mb-0">
            <span class="text-title-large font-weight-medium">Repos</span>
          </div>

          <!-- Remplacé : plus de vacation tenue, on montre celle qui a été cédée, barrée -->
          <div v-else-if="presence === 'replaced'" class="d-flex flex-column">
            <span class="text-headline-large font-weight-medium text-disabled text-decoration-line-through">{{
              shiftName
            }}</span>
            <span class="text-body-small text-medium-emphasis">Remplacé</span>
          </div>

          <div v-else-if="!isShift">
            <span class="text-body-large font-weight-medium">{{ dayType }}</span>
          </div>

          <div class="d-flex flex-column justify-space-between">
            <HourRange v-if="hours" :hours="hours" :ends-next-day="shiftEndsNextDay" :was-patched="wasPatched" />
            <div
              v-if="shiftTeam"
              class="py-0 text-body-small opacity-70"
              style="line-height: 1.2; font-size: 11px !important"
            >
              Dans l'équipe {{ shiftTeam }}
            </div>
            <div v-if="comment" class="py-0 text-body-small opacity-70 entry-comment">{{ comment }}</div>
          </div>
        </div>
      </div>

      <div v-if="enableAssign || showUndoMods || showDelete" class="d-flex align-center ga-2 mr-n2 mt-n2">
        <!-- Note du jour : indépendante de la vacation et des entrées, disponible tout jour -->
        <v-tooltip
          v-if="enableAssign"
          :text="comment ? 'Modifier le commentaire' : 'Ajouter un commentaire'"
          location="top"
        >
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              icon
              size="x-small"
              variant="text"
              :aria-label="comment ? 'Modifier le commentaire' : 'Ajouter un commentaire'"
              @click="showCommentDialog = true"
            >
              <v-icon>{{ comment ? 'mdi-comment-text' : 'mdi-comment-plus-outline' }}</v-icon>
            </v-btn>
          </template>
        </v-tooltip>
        <v-tooltip v-if="enableAssign && canRegisterEntry" text="Modifier" location="top">
          <template #activator="{ props: tooltipProps }">
            <v-btn v-bind="tooltipProps" icon size="x-small" variant="text" @click="emit('open-entry-dialog')">
              <v-icon>mdi-pencil</v-icon>
            </v-btn>
          </template>
        </v-tooltip>
        <v-tooltip v-if="showUndoMods" text="Annuler les modifications" location="top">
          <template #activator="{ props: tooltipProps }">
            <v-btn v-bind="tooltipProps" icon size="x-small" variant="text" @click="undoMods">
              <v-icon>mdi-undo-variant</v-icon>
            </v-btn>
          </template>
        </v-tooltip>
        <v-tooltip v-if="showDelete" text="Supprimer l'entrée" location="top">
          <template #activator="{ props: tooltipProps }">
            <v-btn v-bind="tooltipProps" icon size="x-small" variant="text" @click="deleteAssignment">
              <v-icon>mdi-close</v-icon>
            </v-btn>
          </template>
        </v-tooltip>
      </div>
    </div>

    <Transition name="fade-expand">
      <VariationSelector
        :is-rest-day="isRestDay"
        :in-past="inPast"
        :is-shift="isShift"
        :presence="presence"
        :has-no-demand="hasNoDemand"
        :status="status"
        :pending="pendingKey"
        :variations="variations"
        :selected-variation="selectedVariation"
        @register-mdda="openMddaDialog"
        @patch-hours="patchHours"
        @select-variation="selectVariationForDay"
        @register-vic="registerVIC"
        @register-absence="registerAbsence"
      />
    </Transition>

    <DayCommentDialog v-model="showCommentDialog" :date="date" />

    <MddaDialog
      v-model="showMddaDialog"
      :planned-start="plannedHours.startTime"
      :planned-end="plannedHours.endTime"
      :initial-start="hours?.startTime || plannedHours.startTime"
      :initial-end="hours?.endTime || plannedHours.endTime"
      :loading="mddaLoading"
      @confirm="confirmMdda"
    />
  </div>
</template>

<script setup>
import { concurrentShiftsLabel } from '@/utils/concurrentShifts.js';
import { posterDay } from '@/utils/dayFields.js';
import { useShifts, usePlanningActions } from '@/queries/planning';
import { useDemands } from '@/queries/demands';
import { useSnackbarStore } from '@/stores/snackbarStore';
import { getEffectiveShiftTimes, getDisplayShiftName } from '@/utils/getEffectiveShiftTimes';
import { entryTypes } from '@/utils/entryIcons';
import { dayPresenceClasses } from '@/utils/dayStyle';
import { toDateKey, sameDateKey } from '@/utils/dateKey';

const props = defineProps({
  date: { type: [Date, String], required: true },
  enableAssign: { type: Boolean, default: true },
});

const emit = defineEmits(['open-entry-dialog', 'entry-registered']);

const snackbarStore = useSnackbarStore();
const { shiftsByDay } = useShifts();
const {
  acceptedAsAccepter: myAcceptedAsAccepter,
  acceptedAsPoster: myAcceptedAsPoster,
  ownPendingHybridSubstitutions,
  ownPendingTrueSubstitutions,
  ownPendingTrueSwitches,
} = useDemands();
const {
  deleteAssignment: sendAssignmentDeletion,
  restoreInitialShift: sendRestoration,
  registerEntry: sendEntry,
} = usePlanningActions();

// ─── Date key ─────────────────────────────────────────────────────────────────

const dateKey = computed(() => toDateKey(props.date));

// ─── Vacation data ────────────────────────────────────────────────────────────

const vacation = computed(() => (dateKey.value ? shiftsByDay.value.get(dateKey.value) : null));

// ─── Derived state ────────────────────────────────────────────────────────────

const isRestDay = computed(() => vacation.value?.shiftData?.shift?.type === 'rest');
const isShift = computed(() => !!vacation.value?.shiftData?.shift);
const wasPatched = computed(() => vacation.value?.wasPatched);
const presence = computed(() => vacation.value?.presence ?? 'present');
const conflictText = computed(() => concurrentShiftsLabel(vacation.value));
const isBaseShift = computed(() => vacation.value?.isBaseShift);
const baseShift = computed(() => vacation.value?.baseShift);
const history = computed(() => vacation.value?.history);
const comment = computed(() => vacation.value?.comment || '');
const showCommentDialog = ref(false);
const variations = computed(() => vacation.value?.shiftData?.shift?.variations ?? []);
const selectedVariation = computed(() => vacation.value?.shiftData?.selectedVariation);
const shiftTeam = computed(() => vacation.value?.shiftData?.team?.name || '');
const shiftName = computed(() => getDisplayShiftName(vacation.value));
const shiftEndsNextDay = computed(() => {
  const shift = vacation.value?.shiftData?.shift;
  const variation = vacation.value?.shiftData?.selectedVariation;
  return shift ? (getEffectiveShiftTimes(shift, variation)?.endsNextDay ?? false) : false;
});

const canRegisterEntry = computed(() => {
  const lastEntry = history.value?.[history.value?.length - 1];
  if (lastEntry && lastEntry.type === 'substitution') return false;
  return true;
});

const showUndoMods = computed(() => {
  return vacation.value?.shiftData?.selectedVariation;
});

const showDelete = computed(() => {
  const lastEntry = history?.value?.[history.value?.length - 1];
  if (lastEntry && lastEntry.type !== 'substitution') return true;
  return false;
});

const hours = computed(() => {
  if (vacation.value?.startTime && vacation.value?.endTime) {
    return { startTime: vacation.value.startTime, endTime: vacation.value.endTime };
  }
  return null;
});

/** Horaires théoriques (sans MDDA), pour référence + calcul d'offset côté API */
const plannedHours = computed(() => {
  const shift = vacation.value?.shiftData?.shift;
  const variation = vacation.value?.shiftData?.selectedVariation;
  if (!shift || variation === 'vic' || variation === 'disp' || variation === 'pres') {
    return { startTime: hours.value?.startTime || '', endTime: hours.value?.endTime || '' };
  }
  const effective = getEffectiveShiftTimes(shift, typeof variation === 'object' ? variation : variation);
  return {
    startTime: effective?.startTime || hours.value?.startTime || '',
    endTime: effective?.endTime || hours.value?.endTime || '',
  };
});

const inPast = computed(() => {
  if (!dateKey.value) return false;
  return dateKey.value < new Date().toISOString().slice(0, 10);
});

const status = computed(() => {
  if (vacation.value?.shiftData?.selectedVariation === 'vic') return 'vic';
  if (vacation.value?.shiftData?.selectedVariation) return 'variation';
  return null;
});

const dayType = computed(() => {
  const type = vacation.value?.type;
  return entryTypes.find((e) => e.key === type)?.label ?? null;
});

const hasNoDemand = computed(() => {
  const acceptedAsAccepter = myAcceptedAsAccepter.value.filter((d) => sameDateKey(posterDay(d), props.date));
  const acceptedAsPoster = myAcceptedAsPoster.value.filter((d) => sameDateKey(posterDay(d), props.date));
  const pendingDemand = [
    ...ownPendingHybridSubstitutions.value,
    ...ownPendingTrueSubstitutions.value,
    ...ownPendingTrueSwitches.value,
  ].find((d) => sameDateKey(posterDay(d), props.date));
  return !pendingDemand && !acceptedAsPoster?.length && !acceptedAsAccepter?.length;
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

const typeIcon = (type) => {
  const entry = entryTypes.find((e) => e.key === type);
  return entry ? entry.icon : 'mdi-close';
};

// ─── Actions ──────────────────────────────────────────────────────────────────

const deleteAssignment = async () => {
  try {
    await sendAssignmentDeletion(dateKey.value);
  } catch (err) {
    console.error(err);
    snackbarStore.showError(err.message);
  }
};

const undoMods = async () => {
  try {
    await sendRestoration(dateKey.value);
  } catch (err) {
    console.error(err);
    snackbarStore.showError('Erreur : ' + err.message);
  }
};

const resolveTeamId = (team) => {
  if (!team) return null;
  if (typeof team === 'string') return team;
  return team._id ?? team.id ?? null;
};

const resolveVariationId = (variation) => {
  if (!variation || variation === 'vic' || variation === 'disp' || variation === 'pres') return null;
  if (typeof variation === 'string') {
    return /^[a-f\d]{24}$/i.test(variation) ? variation : null;
  }
  return variation._id ?? null;
};

const basePayload = () => ({
  type: 'modification',
  date: dateKey.value,
  shiftId: vacation.value?.shiftData?.shift?._id,
  teamId: resolveTeamId(vacation.value?.shiftData?.team),
  confirmCreation: true,
});

// Le bouton cliqué (`variation:<id>`, `vic`, `absence`) montre un indicateur de chargement, les autres sont inactifs le temps de l'écriture
const pendingKey = ref(null);

const selectVariationForDay = (variation) =>
  registerEntry(
    {
      ...basePayload(),
      entryType: 'variation',
      selectedVariation: variation?._id ?? null,
    },
    `variation:${variation?._id}`,
  );

const registerAbsence = () =>
  registerEntry(
    {
      ...basePayload(),
      entryType: presence.value === 'present' ? 'disp' : 'pres',
    },
    'absence',
  );

const registerVIC = () =>
  registerEntry(
    {
      ...basePayload(),
      entryType: 'vic',
    },
    'vic',
  );

const registerEntry = async (payload, key = null) => {
  if (pendingKey.value) return;
  pendingKey.value = key;
  try {
    const res = await sendEntry(payload);
    const updated = res?.userShift?.[0];
    if (!updated) {
      throw new Error(res?.message || 'Réponse serveur invalide');
    }
    emit('entry-registered', updated);
    snackbarStore.showNotification(
      payload.type === 'hourPatch' ? 'MDDA enregistrée' : 'Modification enregistrée',
      'onPrimary',
      payload.type === 'hourPatch' ? 'mdi-clock-fast' : 'mdi-check',
    );
  } catch (error) {
    console.error(error);
    snackbarStore.showError('Erreur : ' + error.message);
  } finally {
    pendingKey.value = null;
  }
};

// « Modifier l'horaire » d'un jour sans vacation (affectation) : on rouvre le dialogue des affectations, où les horaires se choisissent
const patchHours = () => emit('open-entry-dialog');

const showMddaDialog = ref(false);
const mddaLoading = ref(false);

const openMddaDialog = () => {
  const shiftId = vacation.value?.shiftData?.shift?._id;
  if (!dateKey.value || !shiftId) {
    snackbarStore.showNotification(
      'Impossible de créer la MDDA : vacation introuvable',
      'onError',
      'mdi-alert-circle-outline',
    );
    return;
  }
  showMddaDialog.value = true;
};

const confirmMdda = async ({ startTime, endTime }) => {
  const shiftId = vacation.value?.shiftData?.shift?._id;
  const teamId = resolveTeamId(vacation.value?.shiftData?.team);

  if (!dateKey.value || !shiftId) {
    snackbarStore.showNotification(
      'Impossible de créer la MDDA : vacation introuvable',
      'onError',
      'mdi-alert-circle-outline',
    );
    return;
  }

  mddaLoading.value = true;

  try {
    await registerEntry({
      type: 'hourPatch',
      date: dateKey.value,
      shiftId,
      teamId,
      selectedVariation: resolveVariationId(vacation.value?.shiftData?.selectedVariation),
      startTime,
      endTime,
      confirmCreation: true,
    });
    showMddaDialog.value = false;
  } finally {
    mddaLoading.value = false;
  }
};
</script>

<style scoped>
.icon-container {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  background-color: rgba(var(--v-theme-primary), 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
}

.shift-card {
  min-width: 300px !important;
}

.fade-expand-enter-active,
.fade-expand-leave-active {
  transition:
    opacity 0.3s ease,
    transform 0.3s ease;
}

.fade-expand-enter-from,
.fade-expand-leave-to {
  opacity: 0;
  transform: translateY(-20px) scale(1);
}

/* Commentaire de l'affectation du jour : trois lignes au plus, un mot long ne déborde pas */
.entry-comment {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  overflow: hidden;
  overflow-wrap: anywhere;
  line-height: 1.3;
  max-width: 18rem;
}
</style>
