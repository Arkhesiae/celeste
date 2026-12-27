import { BUDGET_EVOLUTION, EXPENSES, FIXED_COSTS, RECURRING_COSTS } from '@/data/funding';
import { balanceByMonth, sumAmounts, yearlyCost } from '@/utils/funding';
import { todayInCenter } from '@/queries/centers';

/**
 * Les chiffres de la page « Financement », calculés à partir de data/funding.js : rien n'y change pendant la session, un module de données
 * et ce composable suffisent.
 */
export function useFunding() {
  const today = todayInCenter();
  const sorted = BUDGET_EVOLUTION.toSorted((a, b) => a.date.localeCompare(b.date));
  // De la plus récente à la plus ancienne
  const expenses = EXPENSES.toSorted((a, b) => b.date.localeCompare(a.date));

  // Le reste (ou le déficit) d'une campagne passe à la suivante
  let carried = 0;
  const campaigns = sorted.map((campaign, index) => {
    const end = sorted[index + 1]?.date ?? null;
    const spent = sumAmounts(
      expenses.filter((expense) => expense.date >= campaign.date && (!end || expense.date < end)),
    );
    const previousRemainder = carried;
    const remaining = Math.round((campaign.montant + previousRemainder - spent) * 100) / 100;
    carried = remaining;

    let status = 'en_cours';
    if (campaign.date > today) status = 'a_venir';
    else if (end && today >= end) status = 'termine';

    return { ...campaign, index, status, spent, previousRemainder, remaining };
  });

  return {
    campaigns,
    expenses,
    balances: balanceByMonth(sorted, expenses),
    fixedCosts: FIXED_COSTS,
    recurringCosts: RECURRING_COSTS,
    totalFixedCosts: FIXED_COSTS.reduce((sum, cost) => sum + cost.cout, 0),
    totalAnnualCosts: RECURRING_COSTS.reduce((sum, cost) => sum + yearlyCost(cost), 0),
  };
}
