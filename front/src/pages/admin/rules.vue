<template>
  <v-container>
    <main-title title="Règles de l'application" subtitle="Régler le fonctionnement de l'application" />
    <v-card
      :rounded="smAndDown ? '0' : 'xl'"
      flat
      :color="smAndDown ? 'transparent' : 'surfaceContainer px-6 py-4'"
    >
      <template v-for="(rule, index) in rules" :key="rule.name">
        <div class="d-flex align-center justify-space-between ga-3 py-3 cursor-pointer" @click="startEditing(rule)">
          <div class="min-width-0">
            <div class="d-flex align-center ga-1" :class="{ 'opacity-50': rule.locked }">
              <span class="text-label-large font-weight-bold">{{ rule.name }}</span>
              <v-icon v-if="rule.locked" icon="mdi-lock-outline" size="x-small" color="error" />
              <v-chip v-if="rule.isOverridden" color="primary" size="small" density="compact" variant="tonal">
                Modifiée
              </v-chip>
            </div>
            <span class="text-body-small opacity-50">{{ rule.description }}</span>
          </div>

          <div class="d-flex align-center ga-3 flex-shrink-0">
            <!-- Lecture seule : c'est le clic sur la ligne qui enregistre (sinon l'interrupteur et la ligne basculeraient chacun la valeur) -->
            <v-switch
              v-if="typeof rule.value === 'boolean'"
              :model-value="rule.value"
              readonly
              :class="{ 'custom-switch': !smAndDown }"
              :disabled="rule.locked && !isMasterAdmin"
              density="compact"
            />
            <span v-else class="text-label-large font-weight-bold">{{ summaryOf(rule) }}</span>
            <v-btn
              v-if="rule.isOverridden && !isMasterAdmin"
              icon="mdi-refresh"
              size="small"
              variant="text"
              @click.stop="resetRule(rule)"
            />
            <v-btn
              v-if="isMasterAdmin"
              color="primary"
              :icon="rule.locked ? 'mdi-lock-outline' : 'mdi-lock-open-variant-outline'"
              size="small"
              variant="text"
              @click.stop="askLock(rule)"
            />
          </div>
        </div>
        <v-divider v-if="index < rules.length - 1" />
      </template>
    </v-card>

    <BaseDialog v-model="isEditing" :title="editing?.name ?? ''" max-width="550">
      <template v-if="editing">
        <p class="text-medium-emphasis mb-4">{{ editor.intro ?? editing.description }}</p>
        <v-switch v-model="editing.value.enabled" :label="editor.label" color="primary" class="mb-2" />

        <div v-if="editing.value.enabled" class="d-flex flex-column ga-4">
          <v-text-field
            v-if="editor.emails"
            v-model="emailsInput"
            label="Adresses e-mail des destinataires (séparées par des virgules)"
            placeholder="admin1@example.com, admin2@example.com"
            variant="outlined"
            density="comfortable"
            hide-details
          />
          <div v-for="field in editor.sliders" :key="field.name">
            <div class="d-flex align-center justify-space-between ga-2 mb-1">
              <span class="text-body-medium font-weight-bold">{{ field.label }}</span>
              <span class="text-title-medium font-weight-bold">{{ editing.value[field.name] }} {{ field.suffix }}</span>
            </div>
            <v-slider
              v-model="editing.value[field.name]"
              v-bind="field.range"
              :aria-label="field.label"
              variant="pill"
              size="medium"
              color="primary"
              hide-details
            />
          </div>
        </div>
      </template>

      <template #actions>
        <v-spacer />
        <v-btn color="primary" variant="text" @click="isEditing = false">Annuler</v-btn>
        <v-btn color="primary" variant="text" :loading="isSaving" @click="confirmEditing">Confirmer</v-btn>
      </template>
    </BaseDialog>

    <ConfirmationDialog
      v-model="isConfirmingLock"
      title="Confirmation"
      :text="`Voulez-vous ${lockTarget?.locked ? 'déverrouiller' : 'verrouiller'} cette règle ?`"
      @confirm="toggleLock"
    />
  </v-container>
</template>

<script setup>
import { useAuthStore } from '@/stores/authStore';
import { useSnackbarStore } from '@/stores/snackbarStore';
import { ruleService } from '@/services/ruleService';
import { useDisplay } from 'vuetify';
import { MIN_POINTS_BALANCE } from '@/config/limits';

defineOptions({
  name: 'AdminRules',
  meta: { requiresAuth: true, requiresAdmin: true }, // les administrateurs de centre y accèdent aussi
});

/**
 * Règles dont la valeur est un objet `{ enabled, ... }` : un seul dialogue les édite, décrit ici (interrupteur, champs, résumé de la ligne).
 * Une règle booléenne se bascule d'un clic sur sa ligne. Une nouvelle règle objet = une entrée ici.
 */
const EDITORS = {
  'Mailing administration': {
    label: "Activer l'envoi de mails à l'administration",
    emails: true,
    summary: (value) => `Activé (${value.emails?.length || 0} dest.)`,
  },
  'Envoi différé des demandes': {
    label: "Activer l'envoi différé",
    intro: `Quand une demande est publiée, les agents compatibles sont prévenus par vagues selon leur solde : d'abord les soldes les plus bas (à partir de ${MIN_POINTS_BALANCE} points, tout de suite), puis chaque tranche de points suivante après le délai choisi, et enfin les soldes de 0 et plus.`,
    sliders: [
      { name: 'bandSize', label: "Taille d'une tranche", suffix: 'points', range: { min: 1, max: -MIN_POINTS_BALANCE, step: 1 } },
      { name: 'delayMinutes', label: 'Délai entre deux vagues', suffix: 'minutes', range: { min: 5, max: 120, step: 5 } },
    ],
    summary: (value) => `Activé (${value.delayMinutes} min entre vagues)`,
  },
};
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const authStore = useAuthStore();
const snackbarStore = useSnackbarStore();
const { smAndDown } = useDisplay();

const isMasterAdmin = computed(() => authStore.userData.isAdmin && authStore.userData.adminType === 'master');
// L'administrateur principal lit et écrit les valeurs par défaut (sans centre), un administrateur local celles de son centre
const centerId = computed(() => (isMasterAdmin.value ? null : authStore.userData.centerId));

const rules = ref([]);
const isSaving = ref(false);
const isEditing = ref(false);
const editing = ref(null); // copie de la règle en cours d'édition
const emailsInput = ref('');
const lockTarget = ref(null);
const isConfirmingLock = ref(false);

const editor = computed(() => EDITORS[editing.value?.name] ?? {});
const summaryOf = (rule) => (rule.value?.enabled ? (EDITORS[rule.name]?.summary(rule.value) ?? 'Activé') : 'Désactivé');

/** Exécute une action du serveur puis relit les règles ; une erreur s'affiche et les règles sont relues quand même */
const run = async (action, { saving = false } = {}) => {
  if (saving) isSaving.value = true;
  try {
    await action();
  } catch (err) {
    snackbarStore.showError(err.message || 'Erreur lors de la mise à jour de la règle');
  } finally {
    isSaving.value = false;
    await fetchRules();
  }
};

const fetchRules = async () => {
  try {
    rules.value = await ruleService.getAllRules(centerId.value);
  } catch {
    snackbarStore.showError('Erreur lors du chargement des règles');
  }
};

const saveRule = (rule) =>
  run(() => ruleService.updateRule(rule.name, centerId.value, { value: rule.value, mode: 'static' }), { saving: true });

const startEditing = (rule) => {
  if (rule.locked) {
    if (!isMasterAdmin.value) snackbarStore.showNotification('Règle verrouillée', 'warning', 'mdi-lock');
    return;
  }
  if (typeof rule.value === 'boolean') return saveRule({ ...rule, value: !rule.value });
  if (!EDITORS[rule.name]) return;
  editing.value = JSON.parse(JSON.stringify(rule));
  emailsInput.value = rule.value?.emails?.join(', ') ?? '';
  isEditing.value = true;
};

const confirmEditing = async () => {
  if (editor.value.emails) {
    const emails = emailsInput.value.split(',').map((email) => email.trim()).filter(Boolean);
    const invalid = emails.find((email) => !EMAIL_PATTERN.test(email));
    if (invalid) return snackbarStore.showError(`Adresse e-mail invalide : ${invalid}`);
    editing.value.value.emails = emails;
  }
  await saveRule(editing.value);
  isEditing.value = false;
};

const askLock = (rule) => {
  lockTarget.value = rule;
  isConfirmingLock.value = true;
};

const toggleLock = async () => {
  await run(() => ruleService.toggleLock(lockTarget.value.name, !lockTarget.value.locked));
};

const resetRule = async (rule) => {
  await run(() => ruleService.resetRule(rule.name, centerId.value));
  snackbarStore.showNotification('Règle réinitialisée', 'onPrimary', 'mdi-check');
};

onMounted(fetchRules);
</script>

<style scoped>
.custom-switch {
  transform: scale(1);
}

:deep(.v-switch__track) {
  background: rgba(var(--v-theme-primary), 1) !important;
  /* background: rgba(255, 42, 42, 1) !important; */
  opacity: 0.5 !important;
}

:deep(.v-switch__thumb) {
  background: rgba(var(--v-theme-background), 1) !important;
}

:deep(.v-selection-control--dirty .v-switch__track) {
  opacity: 1 !important;
  background: rgba(var(--v-theme-primary), 1) !important;
}

.custom-switch:deep(.v-switch__track) {
  height: 24px !important;
  border: 1px solid rgba(173, 154, 154, 0.21);
  min-width: 44px !important;
  background: rgba(255, 255, 255, 0.05) !important;
}

.custom-switch:deep(.v-switch__thumb) {
  height: 20px !important;
  background: rgba(var(--v-theme-primary), 1) !important;
  width: 20px !important;
}
</style>
