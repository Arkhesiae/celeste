<template>
  <GenericDialog v-model="modelValue" title="Règles de travail" :max-width="1200" persistent>
    <template #content>
      <!-- Le style des cartes du tableau de bord : étiquette en primaire (text-title-small), titre en gras, tuiles posées sur le
           dialogue en `raised` -->
      <div class="d-flex flex-column ga-6">
        <a
          href="https://www.legifrance.gouv.fr/jorf/article_jo/JORFARTI000049926084"
          target="_blank"
          rel="noopener noreferrer"
          class="tile source-tile text-decoration-none"
        >
          <v-icon icon="mdi-file-document-outline" size="24" color="primary" class="flex-none" />
          <span class="d-flex flex-column min-width-0">
            <span class="text-title-small text-primary">Source</span>
            <span class="text-body-medium font-weight-bold">Arrêté 2024 relatif à l'organisation du travail</span>
          </span>
          <v-icon icon="mdi-open-in-new" size="18" class="ml-auto flex-none opacity-60" />
        </a>

        <section aria-labelledby="rules-computed-title">
          <div class="d-flex flex-column mb-3">
            <span id="rules-computed-title" class="text-title-small text-primary">Contrôlées par Celeste</span>
            <span class="text-body-medium text-medium-emphasis">
              Pour chaque agent, en complément des obligations qui s'appliquent aux cycles de travail en équipe, sont
              garanties :
            </span>
          </div>

          <ul class="rules d-flex flex-column ga-2" role="list">
            <li v-for="rule in rules" :key="rule.id">
              <v-card color="raised" elevation="0" rounded="xl" class="pa-4 d-flex align-center ga-4">
                <span class="rule-icon flex-none" aria-hidden="true">
                  <v-icon :icon="rule.icon" size="20" />
                </span>
                <span class="text-body-medium flex-grow-1">{{ rule.text }}</span>
              </v-card>
            </li>
          </ul>
        </section>

        <section aria-labelledby="rules-other-title">
          <v-card color="raised" elevation="0" class="pa-6 d-flex flex-column ga-3">
            <div class="d-flex flex-column">
              <span id="rules-other-title" class="text-title-small text-primary">Autres dispositions</span>
              <span class="text-title-medium font-weight-bold">Non calculées par Celeste</span>
            </div>
            <p
              v-for="(paragraph, index) in otherProvisions"
              :key="index"
              class="text-body-medium text-medium-emphasis mb-0"
            >
              {{ paragraph }}
            </p>
          </v-card>
        </section>

        <v-alert type="info" icon="mdi-information-outline" rounded="xl">
          Des dispenses sont octroyées par le service à un agent lorsque cela est strictement nécessaire au respect des
          dispositions du présent article.
        </v-alert>
      </div>
    </template>

    <template #footer>
      <v-spacer />
      <v-btn variant="tonal" prepend-icon="mdi-check" @click="closeDialog">Compris</v-btn>
    </template>
  </GenericDialog>
</template>

<script setup>
const modelValue = defineModel({
  type: Boolean,
  default: false,
});

const closeDialog = () => {
  modelValue.value = false;
};

// Règles du texte que le serveur calcule (compatibility.rules.js) ; une règle qu'il ne calcule pas va dans `otherProvisions`
const rules = [
  {
    id: 1,
    icon: 'mdi-clock-outline',
    text: 'Une période de repos minimale de 11 heures après une période de service.',
  },
  {
    id: 2,
    icon: 'mdi-calendar-week',
    text: 'Une période de repos de 35 heures consécutives sur 7 jours glissants.',
  },
  {
    id: 3,
    icon: 'mdi-chart-timeline-variant',
    text: 'Une durée hebdomadaire du travail effectif ne pouvant excéder ni 48 heures sur 7 jours glissants ni 44 heures en moyenne sur une période quelconque de 12 semaines consécutives.',
  },
  {
    id: 4,
    icon: 'mdi-calendar-remove',
    text: 'Un agent ne peut travailler plus de 5 jours consécutifs, temps de trajet exclu.',
  },
  {
    id: 5,
    icon: 'mdi-bed',
    text: "Un agent bénéficie d'une période de repos minimale de 12 heures après une vacation de contrôle de nuit.",
  },
  {
    id: 6,
    icon: 'mdi-bread-slice',
    text: 'Un agent ne peut exercer plus de deux vacations de contrôle consécutives empiétant sur la plage 00 h 00-06 h 00.',
  },
  {
    id: 7,
    icon: 'mdi-moon-waning-crescent',
    text: "Un agent bénéficie d'une période de repos minimale de 48 heures après deux vacations consécutives de contrôle de nuit.",
  },
];

// Le reste de l'article, que l'application ne contrôle pas
const otherProvisions = [
  "Les 7 jours glissants mentionnés aux alinéas précédents s'entendent du 1er jour de la période considérée à 0 heure au 7e jour à 23 h 59.",
  "Une vacation de jour ne peut débuter avant 6 heures ni se terminer après 1 heure le lendemain du début de la vacation. Durant la période comprise entre 5 heures et 24 heures un agent ne peut commencer qu'une seule vacation de contrôle.",
  'Une vacation de contrôle ne peut être programmée pour une durée inférieure à 5 heures.',
  "La durée maximale d'une vacation de contrôle de jour est de 10 heures.",
  "La durée maximale d'une vacation de contrôle de nuit est de 11 heures (durée augmentée d'une heure les nuits d'automne de changement d'heure).",
  "Le décalage entre la première et la dernière heure de début ainsi qu'entre la première et la dernière heure de fin des vacations élémentaires, hors vacation de nuit, au sein d'une même vacation générique est de 5 heures maximum. Cette durée est portée à 3 heures pour les CRNA.",
  "La durée maximale d'une plage de tenue de poste de contrôle est de 2,5 heures pour les organismes des listes 1 à 3 et de 4 heures pour les organismes des listes 4 et 5.",
  "La durée minimale d'une pause entre deux plages de tenue de poste est de 30 minutes. Une pause pour le déjeuner est obligatoire pour une vacation de contrôle d'une durée de 6 heures ou plus et incluant la plage 11 heures-13 heures. La pause pour le repas est d'une durée minimale de 45 minutes, et peut être portée à 1 heure dans la mesure du possible.",
];
</script>

<style scoped>
.rules {
  list-style: none;
  padding: 0;
}

/* Icône de règle dans une pastille de la couleur primaire, comme les badges du tableau de bord */
.rule-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgb(var(--v-theme-primaryContainer));
  color: rgb(var(--v-theme-onPrimaryContainer));
}

/* Lien vers le texte : une tuile (survol, appui, focus clavier) posée sur le dialogue */
.source-tile {
  --tile-bg: rgb(var(--v-theme-raised));
  flex-direction: row;
  align-items: center;
  gap: 16px;
  min-height: 0;
  padding: 16px;
}
</style>
