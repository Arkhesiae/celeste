<template>
  <v-form ref="form" v-model="isValid" @submit.prevent="handleSubmit">
    <v-card color="transparent" elevation="0" class="pa-0">
      <v-card-text>
        <v-row>
          <v-col cols="12" md="6">
            <p class="text-body-small text-medium-emphasis">
              Votre ticket sera transmis à l'administrateur local du centre choisi et à l'administrateur principal.
            </p>

            <div class="my-6">
              <VersionSelector
                :has-data="!!centers && centers.length > 0"
                :selection="formData.center"
                :title="formData.center ? formData.center.name : 'Selectionnez un centre'"
                :subtitle="formData.center ? formData.center.OACI : 'Selectionnez un centre'"
              >
                <template #dialog>
                  <EntitySelector
                    title=""
                    :model-value="formData.center"
                    :items="centers"
                    item-title="name"
                    item-subtitle="OACI"
                    item-key="_id"
                    item-status="status"
                    item-prefix="Centre"
                    @update:model-value="formData.center = $event"
                  />
                </template>
              </VersionSelector>
              <div v-if="!formData.center" class="text-body-small text-error mt-4">Le centre est obligatoire</div>
            </div>
            <v-select
              v-model="formData.type"
              :items="ticketTypes"
              placeholder="Type de ticket"
              :rules="[(v) => !!v || 'Le type de ticket est requis']"
              required
              flat
              variant="solo"
              rounded="xl"
              class="my-4"
              density="default"
            >
              <template #item="{ props, item }">
                <v-list-item v-bind="props" :title="item.title" />
              </template>

              <template #selection="{ props, item }">
                <v-list-item class="font-weight-bold" base-color="onSurface" v-bind="props" :title="item.title">
                  <template #prepend>
                    <v-icon
                      :icon="
                        item.value === 'assistance'
                          ? 'mdi-help-circle'
                          : item.value === 'review'
                            ? 'mdi-bug'
                            : 'mdi-email'
                      "
                    />
                  </template>
                </v-list-item>
              </template>
            </v-select>
          </v-col>
          <v-col cols="12" md="12">
            <v-text-field
              v-model="formData.email"
              label="Email"
              :rules="[(v) => !!v || 'L\'email est requis']"
              required
              variant="outlined"
              rounded="xl"
              class="mb-4"
            />

            <v-text-field
              v-model="formData.subject"
              label="Sujet"
              :rules="[(v) => !!v || 'Le sujet est requis']"
              required
              variant="solo-filled"
              flat
              rounded="xl"
              class="mb-4"
            />

            <v-textarea
              v-model="formData.message"
              label="Ticket"
              :rules="[(v) => !!v || 'Le ticket est requis']"
              required
              variant="solo-filled"
              flat
              rounded="xl"
              rows="5"
              class="mb-4"
            />
          </v-col>
        </v-row>
      </v-card-text>

      <v-card-actions class="px-6 py-0 mb-16 justify-end">
        <v-btn
          color="onBackground"
          type="submit"
          :block="smAndDown ? true : false"
          :loading="loading"
          :disabled="!canSubmit || loading"
          :rounded="smAndDown ? 'xl' : 'lg'"
          :height="smAndDown ? '48' : '32'"
          variant="flat"
          class="px-4"
        >
          Envoyer
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-form>
</template>

<script setup>
import { useSnackbarStore } from '@/stores/snackbarStore';
import { useTicketActions } from '@/queries/tickets';
import { useCenters } from '@/queries/centers';
import { useDisplay } from 'vuetify';

const { smAndDown } = useDisplay();

const { centers } = useCenters();
const { createTicket } = useTicketActions();
const snackbarStore = useSnackbarStore();
const form = ref(null);
const isValid = ref(false);
const loading = ref(false);

// Tous les champs sont requis, le centre compris
const canSubmit = computed(
  () => !!(formData.type && formData.subject && formData.email && formData.message && formData.center),
);

const ticketTypes = [
  { title: "Demande d'assistance", value: 'assistance' },
  { title: 'Signaler un bug', value: 'review' },
  { title: 'Autre', value: 'other' },
];

const formData = reactive({
  type: null,
  subject: '',
  email: '',
  message: '',
  center: null,
});

const handleSubmit = async () => {
  if (!form.value.validate()) return;

  loading.value = true;
  try {
    await createTicket({
      type: formData.type,
      subject: formData.subject,
      email: formData.email,
      message: formData.message,
      centerId: formData.center._id,
    });

    snackbarStore.showNotification('Ticket envoyé !', 'onPrimary', 'mdi-email-fast-outline');
    resetForm();
  } catch (error) {
    console.error("Erreur lors de l'envoi du ticket:", error);
    snackbarStore.showNotification(error.message || "Erreur lors de l'envoi du ticket", 'error', 'mdi-alert-circle');
  } finally {
    loading.value = false;
  }
};

const resetForm = () => {
  formData.type = null;
  formData.subject = '';
  formData.center = null;
  formData.email = '';
  formData.message = '';
  form.value.reset();
};
</script>

<style scoped>
.v-card {
  background: rgba(var(--v-theme-background), 0.4);
  backdrop-filter: blur(10px);
}
</style>
