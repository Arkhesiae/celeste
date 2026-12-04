<template>
  <v-container class="announcements-admin">
    <!-- ── Header ──────────────────────────────────────────────────────────── -->
    <MainTitle title="Bannières" subtitle="Gérer les bannières affichées sur le tableau de bord des utilisateurs">
      <template #actions>
        <v-btn
          color="primary"
          variant="flat"
          rounded="xl"
          height="36"
          size="small"
          prepend-icon="mdi-plus"
          @click="openCreateDialog"
        >
          Nouvelle bannière
        </v-btn>
      </template>
    </MainTitle>

    <!-- ── Stats row ───────────────────────────────────────────────────────── -->
    <v-row class="mb-6">
      <v-col v-for="stat in statCards" :key="stat.key" cols="12" sm="6" md="3">
        <v-card class="stat-card pa-5" color="surfaceContainerLow" flat>
          <div class="d-flex align-center ga-4">
            <v-avatar :color="stat.color" variant="tonal" size="40">
              <v-icon :icon="stat.icon" size="18" />
            </v-avatar>
            <div>
              <div class="text-headline-small font-weight-bold">{{ stat.value }}</div>
              <div class="text-body-small text-medium-emphasis">{{ stat.label }}</div>
            </div>
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- ── Active announcements list ───────────────────────────────────────── -->
    <v-card color="surfaceContainerLow" flat class="mb-6">
      <v-card-title class="pa-6 pb-2 d-flex align-center justify-space-between">
        <span class="text-body-large font-weight-semibold">Bannières actives</span>
        <v-chip size="small" color="primary" label>{{ activeAnnouncements.length }}</v-chip>
      </v-card-title>
      <v-card-text class="pa-4">
        <div v-if="loading" class="d-flex justify-center pa-8">
          <v-progress-circular indeterminate color="primary" size="32" />
        </div>

        <div v-else-if="activeAnnouncements.length === 0" class="empty-state">
          <UndrawNewsfeed class="art-illustration art-illustration--static" style="width: 120px" />
          <p class="text-body-medium text-medium-emphasis mt-2 mb-0">Aucune bannière active</p>
        </div>

        <div v-else class="announcements-list">
          <div v-for="ann in activeAnnouncements" :key="ann._id" class="announcement-row" :class="`accent-${ann.type}`">
            <!-- Type indicator -->
            <div class="row-accent" />

            <!-- Content -->
            <div class="row-body">
              <div class="row-header">
                <div class="d-flex align-center ga-2">
                  <v-icon :icon="typeConfig[ann.type]?.icon" size="16" :color="typeConfig[ann.type]?.color" />
                  <span class="text-body-medium font-weight-semibold">{{ ann.title }}</span>
                </div>
                <div class="d-flex align-center ga-2">
                  <v-chip v-if="ann.isPermanent" size="x-small" color="onBackground" label>
                    <v-icon start size="10">mdi-pin</v-icon>
                    Permanent
                  </v-chip>
                  <v-chip v-if="!ann.isGlobal" size="x-small" color="tertiary" label>
                    <v-icon start size="10">mdi-office-building</v-icon>
                    Local
                  </v-chip>
                  <v-chip size="x-small" :color="typeConfig[ann.type]?.color" label variant="tonal">
                    {{ typeConfig[ann.type]?.label }}
                  </v-chip>
                </div>
              </div>
              <p class="text-body-small text-medium-emphasis message-preview mb-0">{{ ann.message }}</p>
              <div class="row-footer">
                <span class="text-body-small text-disabled">
                  <template v-if="ann.createdBy">Par {{ ann.createdBy.name }} {{ ann.createdBy.lastName }} ·</template>
                  {{ formatDateTime(ann.createdAt) }}
                </span>
                <span v-if="ann.expiresAt" class="text-body-small text-warning">
                  <v-icon size="12">mdi-clock-outline</v-icon>
                  Expire le {{ formatDateTime(ann.expiresAt) }}
                </span>
                <span class="text-body-small text-medium-emphasis">
                  <v-icon size="12">mdi-account-check</v-icon>
                  {{ ann.acknowledgedBy?.length ?? 0 }} acquittements
                </span>
              </div>
            </div>

            <!-- Actions -->
            <div class="row-actions">
              <v-switch
                :model-value="ann.isActive"
                density="compact"
                color="primary"
                class="mr-2"
                @update:model-value="toggleActive(ann)"
              />
              <v-btn icon size="small" variant="text" @click="openEditDialog(ann)">
                <v-icon size="16">mdi-pencil-outline</v-icon>
              </v-btn>
              <v-btn icon size="small" variant="text" color="error" @click="confirmDelete(ann)">
                <v-icon size="16">mdi-trash-can-outline</v-icon>
              </v-btn>
            </div>
          </div>
        </div>
      </v-card-text>
    </v-card>

    <!-- ── Inactive / archived ──────────────────────────────────────────────── -->
    <v-card color="surfaceContainerLow" flat>
      <v-card-title class="pa-6 pb-2 d-flex align-center justify-space-between">
        <span class="text-body-large font-weight-semibold">Archivées / Inactives</span>
        <v-chip size="small" label>{{ inactiveAnnouncements.length }}</v-chip>
      </v-card-title>
      <v-card-text class="pa-4">
        <div v-if="inactiveAnnouncements.length === 0" class="empty-state">
          <p class="text-body-small text-disabled mb-0">Aucune bannière archivée</p>
        </div>
        <div v-else class="announcements-list">
          <div v-for="ann in inactiveAnnouncements" :key="ann._id" class="announcement-row inactive">
            <div class="row-accent" />
            <div class="row-body">
              <div class="row-header">
                <span class="text-body-medium text-medium-emphasis">{{ ann.title }}</span>
                <v-chip size="x-small" label>{{ typeConfig[ann.type]?.label }}</v-chip>
              </div>
              <p class="text-body-small text-disabled message-preview mb-0">{{ ann.message }}</p>
            </div>
            <div class="row-actions">
              <v-switch
                :model-value="ann.isActive"
                density="compact"
                color="primary"
                @update:model-value="toggleActive(ann)"
              />
              <v-btn icon size="small" variant="text" color="error" @click="confirmDelete(ann)">
                <v-icon size="16">mdi-trash-can-outline</v-icon>
              </v-btn>
            </div>
          </div>
        </div>
      </v-card-text>
    </v-card>

    <!-- ═══════════════════════════════════════════════════════════════════════
         Create / Edit dialog
    ═══════════════════════════════════════════════════════════════════════ -->
    <GenericDialog
      v-model="dialog"
      :title="editingId ? 'Modifier la bannière' : 'Nouvelle bannière'"
      max-width="640"
      persistent
      retain-focus
      @close="closeDialog"
    >
      <template #content>
        <div>
          <p class="text-body-small text-medium-emphasis mb-6">
            {{
              editingId
                ? 'Modifiez les champs ci-dessous.'
                : 'La bannière sera visible immédiatement sur le tableau de bord.'
            }}
          </p>

          <!-- Live preview -->
          <div class="preview-banner mb-6" :class="`type-${form.type}`">
            <div class="preview-accent" />
            <div class="preview-content">
              <v-icon :icon="typeConfig[form.type]?.icon" size="16" :color="typeConfig[form.type]?.color" />
              <div class="preview-text">
                <span class="preview-title">{{ form.title || 'Titre de la bannière' }}</span>
                <span class="preview-msg">{{ form.message || 'Message de la bannière…' }}</span>
              </div>
              <v-chip v-if="form.isPermanent" size="x-small" label class="ml-1">
                <v-icon start size="10">mdi-pin</v-icon>
                Permanent
              </v-chip>
              <v-btn v-else size="x-small" variant="tonal" rounded="xl" class="ml-1">J'ai compris</v-btn>
            </div>
          </div>

          <!-- Type selector -->
          <div class="mb-4">
            <div class="text-body-small text-medium-emphasis mb-2">Type</div>
            <div class="d-flex ga-2 flex-wrap">
              <v-btn
                v-for="t in typeOptions"
                :key="t.value"
                size="small"
                rounded="xl"
                :variant="form.type === t.value ? 'flat' : 'tonal'"
                :color="form.type === t.value ? t.color : ''"
                @click="form.type = t.value"
              >
                <v-icon start size="14">{{ t.icon }}</v-icon>
                {{ t.label }}
              </v-btn>
            </div>
          </div>

          <!-- Title -->
          <v-text-field
            v-model="form.title"
            label="Titre"
            variant="solo-filled"
            flat
            rounded="xl"
            bg-color="surfaceContainer"
            class="mb-3"
            :rules="[(v) => !!v || 'Requis']"
            counter="80"
            maxlength="80"
          />

          <!-- Message -->
          <v-textarea
            v-model="form.message"
            label="Message"
            variant="solo-filled"
            flat
            rounded="xl"
            bg-color="surfaceContainer"
            rows="3"
            class="mb-4"
            :rules="[(v) => !!v || 'Requis']"
            counter="500"
            maxlength="500"
          />

          <!-- Options row -->
          <v-row dense class="mb-2">
            <!-- Permanent toggle -->
            <v-col cols="12" sm="6">
              <v-card color="surfaceContainer" flat class="pa-4">
                <div class="d-flex align-center justify-space-between">
                  <div>
                    <div class="text-body-medium font-weight-medium">Permanent</div>
                    <div class="text-body-small text-medium-emphasis">Non dismissible par les utilisateurs</div>
                  </div>
                  <v-switch v-model="form.isPermanent" density="compact" color="primary" />
                </div>
              </v-card>
            </v-col>

            <!-- Global / Local toggle (master admin only) -->
            <v-col v-if="isMasterAdmin" cols="12" sm="6">
              <v-card color="surfaceContainer" flat class="pa-4">
                <div class="d-flex align-center justify-space-between">
                  <div>
                    <div class="text-body-medium font-weight-medium">Portée globale</div>
                    <div class="text-body-small text-medium-emphasis">Visible par tous les centres</div>
                  </div>
                  <v-switch v-model="form.isGlobal" density="compact" color="primary" />
                </div>
              </v-card>
            </v-col>
          </v-row>

          <!-- Center picker (local mode) -->
          <v-select
            v-if="isMasterAdmin && !form.isGlobal"
            v-model="form.centerId"
            :items="centers"
            item-title="name"
            item-value="_id"
            label="Centre"
            variant="solo-filled"
            flat
            rounded="xl"
            bg-color="surfaceContainer"
            class="mb-3 mt-3"
            :rules="[(v) => form.isGlobal || !!v || 'Sélectionnez un centre']"
          />

          <!-- Expiry date -->
          <v-text-field
            v-model="form.expiresAt"
            label="Date d'expiration (optionnel)"
            type="datetime-local"
            variant="solo-filled"
            flat
            rounded="xl"
            bg-color="surfaceContainer"
            class="mt-3"
            clearable
            hint="Laisser vide pour ne pas expirer automatiquement"
            persistent-hint
          />
        </div>
      </template>

      <template #footer>
          <v-btn variant="text" color="onSurface" :disabled="saving" @click="closeDialog"> Annuler </v-btn>
          <v-spacer />
          <v-btn
            color="primary"
            variant="flat"
            rounded="xl"
            :loading="saving"
            :disabled="!formValid"
            @click="submitForm"
          >
            {{ editingId ? 'Enregistrer' : 'Publier' }}
          </v-btn>
      </template>
    </GenericDialog>

    <ConfirmationDialog
      v-model="deleteDialog"
      title="Supprimer la bannière"
      :text="deleteText"
      confirm-label="Supprimer"
      cancel-label="Annuler"
      :confirm-color="'error'"
      @confirm="executeDelete"
      @cancel="deleteDialog = false"
    />
  </v-container>
</template>

<script setup>
import { formatDateTime } from '@/utils/formatDate';
import { useAuthStore } from '@/stores/authStore';
import { useAllBanners, useBannerActions } from '@/queries/banners';
import { useCenters } from '@/queries/centers';
import { useSnackbarStore } from '@/stores/snackbarStore';

const authStore = useAuthStore();
const { allBanners, loading, refresh: refreshBanners } = useAllBanners();
const { create, update, remove } = useBannerActions();
const saving = ref(false);
const { centers } = useCenters();
const snackbarStore = useSnackbarStore();

/** Une action sur les bannières : son message de réussite, ou celui de l'échec ; renvoie `true` si elle a réussi */
const runBannerAction = async (action, successMessage, failureMessage, successIcon = 'mdi-check-circle') => {
  saving.value = true;
  try {
    await action();
    if (successMessage) snackbarStore.showNotification(successMessage, 'success', successIcon);
    return true;
  } catch (error) {
    snackbarStore.showNotification(`${failureMessage} : ${error.message}`, 'error', 'mdi-alert-circle');
    return false;
  } finally {
    saving.value = false;
  }
};

const isMasterAdmin = computed(() => authStore.userData.adminType === 'master');

// ── Type config ───────────────────────────────────────────────────────────
const typeConfig = {
  info: { icon: 'mdi-information-outline', color: 'blue', label: 'Information' },
  warning: { icon: 'mdi-alert-outline', color: 'orange', label: 'Avertissement' },
  maintenance: { icon: 'mdi-tools', color: 'red', label: 'Maintenance' },
  update: { icon: 'mdi-update', color: 'green', label: 'Mise à jour' },
};

const typeOptions = [
  { value: 'info', label: 'Information', icon: 'mdi-information-outline', color: 'blue' },
  { value: 'warning', label: 'Avertissement', icon: 'mdi-alert-outline', color: 'orange' },
  { value: 'maintenance', label: 'Maintenance', icon: 'mdi-tools', color: 'red' },
  { value: 'update', label: 'Mise à jour', icon: 'mdi-update', color: 'green' },
];

// ── Computed lists ────────────────────────────────────────────────────────
const activeAnnouncements = computed(() => allBanners.value.filter((a) => a.isActive));
const inactiveAnnouncements = computed(() => allBanners.value.filter((a) => !a.isActive));

// ── Stats ─────────────────────────────────────────────────────────────────
const statCards = computed(() => [
  {
    key: 'total',
    label: 'Total',
    value: allBanners.value.length,
    icon: 'mdi-bullhorn',
    color: 'primary',
  },
  {
    key: 'active',
    label: 'Actives',
    value: activeAnnouncements.value.length,
    icon: 'mdi-check-circle-outline',
    color: 'success',
  },
  {
    key: 'permanent',
    label: 'Permanentes',
    value: allBanners.value.filter((a) => a.isPermanent).length,
    icon: 'mdi-pin',
    color: 'secondary',
  },
  {
    key: 'acknowledged',
    label: 'Acquittements',
    value: allBanners.value.reduce((sum, a) => sum + (a.acknowledgedBy?.length ?? 0), 0),
    icon: 'mdi-account-check',
    color: 'tertiary',
  },
]);

// ── Form state ─────────────────────────────────────────────────────────────
const dialog = ref(false);
const editingId = ref(null);
const defaultForm = () => ({
  title: '',
  message: '',
  type: 'info',
  isPermanent: false,
  isActive: true,
  isGlobal: true,
  centerId: authStore.userData.centerId ?? null,
  expiresAt: null,
});
const form = ref(defaultForm());

const formValid = computed(
  () => form.value.title?.trim() && form.value.message?.trim() && (form.value.isGlobal || !!form.value.centerId),
);

const deleteDialog = ref(false);
const deleteText = ref('');
const deletingAnnouncement = ref(null);

// ── Helpers ───────────────────────────────────────────────────────────────

// ── Dialog actions ────────────────────────────────────────────────────────
const openCreateDialog = () => {
  editingId.value = null;
  form.value = defaultForm();
  dialog.value = true;
};

const openEditDialog = (ann) => {
  editingId.value = ann._id;
  form.value = {
    title: ann.title,
    message: ann.message,
    type: ann.type,
    isPermanent: ann.isPermanent,
    isActive: ann.isActive,
    isGlobal: ann.isGlobal,
    centerId: ann.centerId ?? null,
    expiresAt: ann.expiresAt ? new Date(ann.expiresAt).toISOString().slice(0, 16) : null,
  };
  dialog.value = true;
};

const closeDialog = () => {
  dialog.value = false;
  editingId.value = null;
};

const submitForm = async () => {
  const payload = {
    ...form.value,
    expiresAt: form.value.expiresAt ? new Date(form.value.expiresAt).toISOString() : null,
  };

  const done = editingId.value
    ? await runBannerAction(() => update(editingId.value, payload), 'Bannière mise à jour', 'Erreur lors de la mise à jour')
    : await runBannerAction(() => create(payload), 'Bannière créée avec succès', 'Erreur lors de la création', 'mdi-bullhorn');
  if (done) closeDialog();
};

const toggleActive = async (ann) => {
  await runBannerAction(() => update(ann._id, { isActive: !ann.isActive }), 'Bannière mise à jour', 'Erreur lors de la mise à jour');
};

const confirmDelete = (ann) => {
  deletingAnnouncement.value = ann;
  deleteText.value = `Êtes-vous sûr de vouloir supprimer la bannière "${ann.title}" ?`;
  deleteDialog.value = true;
};

const executeDelete = async () => {
  const done = await runBannerAction(() => remove(deletingAnnouncement.value._id), 'Bannière supprimée', 'Erreur lors de la suppression', 'mdi-trash-can');
  if (!done) return;
  deleteDialog.value = false;
  deletingAnnouncement.value = null;
};

// ── Lifecycle ─────────────────────────────────────────────────────────────
onMounted(async () => {
  await runBannerAction(() => refreshBanners(true), null, 'Erreur lors du chargement des bannières');
});
</script>

<style scoped>
.announcements-admin {
  padding-top: 2rem;
  padding-bottom: 4rem;
}

/* ── Stat cards ─────────────────────────────────────────────────────────── */
.stat-card {
  transition: transform 0.2s ease;
}
.stat-card:hover {
  transform: translateY(-2px);
}

/* ── Announcement row ───────────────────────────────────────────────────── */
.announcements-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.announcement-row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 12px 12px 16px;
  border-radius: 12px;
  background: rgba(var(--v-theme-surfaceContainerHigh), 0.5);
  border: 1px solid rgba(var(--v-theme-outline), 0.08);
  transition: background 0.2s ease;
}

.announcement-row.inactive {
  opacity: 0.5;
}

.announcement-row:hover {
  background: rgba(var(--v-theme-surfaceContainerHigh), 1);
}

.row-accent {
  position: absolute;
  left: 0;
  top: 8px;
  bottom: 8px;
  width: 3px;
  border-radius: 4px;
}

.accent-info .row-accent {
  background: #42a5f5;
}
.accent-warning .row-accent {
  background: #ffa726;
}
.accent-maintenance .row-accent {
  background: #ef5350;
}
.accent-update .row-accent {
  background: #66bb6a;
}

.row-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.row-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.message-preview {
  white-space: pre-line;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.row-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 2px;
}

.row-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

/* ── Empty state ─────────────────────────────────────────────────────────── */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px;
}

/* ── Dialog ──────────────────────────────────────────────────────────────── */
/* ── Live preview ────────────────────────────────────────────────────────── */
.preview-banner {
  position: relative;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(var(--v-theme-outline), 0.12);
  background: rgba(var(--v-theme-surfaceContainer), 1);
}

.preview-accent {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
}

.preview-content {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px 10px 18px;
  flex-wrap: wrap;
}

.preview-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.preview-title {
  font-size: 12px;
  font-weight: 600;
  color: rgba(var(--v-theme-onSurface), 0.85);
}

.preview-msg {
  font-size: 11px;
  color: rgba(var(--v-theme-onSurface), 0.55);
  white-space: pre-line;
}

.type-info .preview-accent {
  background: #42a5f5;
}
.type-warning .preview-accent {
  background: #ffa726;
}
.type-maintenance .preview-accent {
  background: #ef5350;
}
.type-update .preview-accent {
  background: #66bb6a;
}
</style>
