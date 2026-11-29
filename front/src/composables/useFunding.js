import { computed, reactive } from 'vue';
import { BUDGET_EVOLUTION, EXPENSES, FIXED_COSTS, RECURRING_COSTS } from '@/data/funding';

/**
 * Les chiffres de la page « Financement », calculés à partir de data/funding.js. C'était un store Pinia (412 lignes, dont la plupart
 * des membres ne servaient à rien) : rien n'y change pendant la session, un module de données et ce composable suffisent.
 */
export function useFunding() {
  // List of campaigns with their start and end date (sorted by date)
  const campaigns = computed(() => {
    // On trie d'abord par date décroissante
    const sorted = [...BUDGET_EVOLUTION].sort((a, b) => new Date(a.date) - new Date(b.date));
    return sorted.map((campaign, idx, arr) => {
      const startDate = new Date(campaign.date);
      const endDate = arr[idx + 1] ? new Date(arr[idx + 1].date) : null;
      return {
        index: idx,
        ...campaign,
        startDate,
        endDate,
        expenses: EXPENSES.filter((exp) => {
          const d = new Date(exp.date);
          if (endDate) {
            return d >= startDate && d < endDate;
          } else {
            return d >= startDate;
          }
        }),
      };
    });
  });

  function getCampaignsStatus(campaigns) {
    const now = new Date();
    // Trie les campagnes par date de début décroissante
    const sorted = [...campaigns].sort((a, b) => parseDate(b.startDate) - parseDate(a.startDate));
    return sorted.map((c) => {
      const start = parseDate(c.startDate);
      const end = c.endDate ? parseDate(c.endDate) : null;
      if (start > now) {
        return { ...c, status: 'a_venir' };
      }

      if ((!end && start <= now) || (start <= now && end >= now)) {
        return { ...c, status: 'en_cours' };
      }
      return { ...c, status: 'termine' };
    });
  }

  function parseDate(dateStr) {
    // Si c'est déjà un format ISO ou reconnu, ça marche directement
    const date = new Date(dateStr);
    if (!isNaN(date)) return date;
    // Sinon, on tente le format dd/mm/yyyy
    const match = /^\d{2}\/\d{2}\/\d{4}$/.exec(dateStr);
    if (match) {
      const [day, month, year] = dateStr.split('/');
      return new Date(`${year}-${month}-${day}T00:00:00`);
    }
    return new Date(NaN);
  }

  // Campaigns with status
  const campaignsWithStatus = computed(() => getCampaignsStatus(campaigns.value));

  const totalFixedCosts = computed(() => {
    return FIXED_COSTS.reduce((total, cost) => total + cost.cout, 0);
  });

  const totalAnnualCosts = computed(() => {
    return RECURRING_COSTS.reduce(
      (total, cost) =>
        total +
        cost.cout *
          (cost.periodicite === 'mois'
            ? 12
            : cost.periodicite === 'annuel'
              ? 1
              : cost.periodicite === 'semestriel'
                ? 2
                : 1),
      0,
    );
  });

  return reactive({
    fixedCosts: FIXED_COSTS,
    recurringCosts: RECURRING_COSTS,
    campaignsWithStatus,
    totalFixedCosts,
    totalAnnualCosts,
  });
}
