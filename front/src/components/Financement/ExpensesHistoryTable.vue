<template>
  <v-card elevation="0" color="surfaceContainer" class="pa-6 d-flex flex-column ga-2">
    <div class="d-flex flex-column">
      <span class="text-title-small text-primary">Détail</span>
      <span class="text-title-medium font-weight-bold">Historique des dépenses</span>
    </div>

    <v-table class="bg-transparent" density="comfortable">
      <thead>
        <tr>
          <th v-if="!smAndDown">Catégorie</th>
          <th>Nom</th>
          <th>Date</th>
          <th class="text-end">Montant</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(expense, index) in expenses" :key="index">
          <td v-if="!smAndDown">{{ EXPENSE_CATEGORIES[expense.categorie]?.label }}</td>
          <td :class="{ 'text-body-small': smAndDown }">{{ expense.description }}</td>
          <td class="text-body-small text-medium-emphasis text-no-wrap">
            {{ formatDay(expense.date, { day: '2-digit', month: '2-digit', year: 'numeric' }) }}
          </td>
          <td class="text-end font-weight-bold text-primary text-no-wrap">{{ formatEuro(expense.montant) }}</td>
        </tr>
        <tr v-if="!expenses.length">
          <td :colspan="smAndDown ? 3 : 4" class="text-center text-medium-emphasis">
            Aucune dépense sur cette période
          </td>
        </tr>
      </tbody>
      <tfoot v-if="expenses.length">
        <tr>
          <th :colspan="smAndDown ? 2 : 3" class="font-weight-bold">Total</th>
          <td class="text-end font-weight-bold text-no-wrap">{{ formatEuro(sumAmounts(expenses)) }}</td>
        </tr>
      </tfoot>
    </v-table>
  </v-card>
</template>

<script setup>
import { useDisplay } from 'vuetify';
import { EXPENSE_CATEGORIES } from '@/data/funding';
import { formatDay } from '@/utils/dayFields';
import { formatEuro, sumAmounts } from '@/utils/funding';

const { smAndDown } = useDisplay();

defineProps({
  // De la plus récente à la plus ancienne
  expenses: { type: Array, required: true },
});
</script>
