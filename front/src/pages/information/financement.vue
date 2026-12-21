<template>
  <v-container class="page-art-content" :class="smAndDown ? 'mb-16' : ''">
    <PageIllustration><UndrawBudgeting /></PageIllustration>
    <MainTitle title="Financement" subtitle="Budget, dépenses et coûts du site" />

    <div class="funding d-flex flex-column ga-12">
      <div class="funding__overview">
        <CurrentBudgetCard v-model="selected" :campaigns="campaigns" />
        <FundingFiguresCard />
        <BudgetTrendCard class="funding__trend" :balances="balances" />
      </div>

      <ExpensesSection :expenses="expenses" />

      <div class="funding__costs">
        <FixedCostsCard />
        <RecurringCostsCard />
      </div>
    </div>
  </v-container>
</template>

<script setup>
import { useDisplay } from 'vuetify';
import { useFunding } from '@/composables/useFunding';

const { smAndDown } = useDisplay();
const { campaigns, expenses, balances } = useFunding();

// La campagne en cours, sinon la plus récente
const selected = ref((campaigns.find((campaign) => campaign.status === 'en_cours') ?? campaigns.at(-1)).index);
</script>

<style scoped>
/* La page se règle sur sa propre largeur */
.funding {
  container-type: inline-size;
}

.funding__overview,
.funding__costs {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.funding__costs {
  align-items: start;
}

@container (min-width: 600px) {
  .funding__overview,
  .funding__costs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .funding__trend {
    grid-column: 1 / -1;
  }
}

@container (min-width: 1000px) {
  .funding__overview {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .funding__trend {
    grid-column: auto;
  }
}
</style>
