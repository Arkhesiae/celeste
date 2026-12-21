// Calculs de la page « Financement » : fonctions pures sur des jours « AAAA-MM-JJ ». Les montants s'additionnent en centimes.
import { Temporal } from 'temporal-polyfill';

const cents = (amount) => Math.round(amount * 100);

export const sumAmounts = (expenses) => expenses.reduce((total, expense) => total + cents(expense.montant), 0) / 100;

export const monthKey = (day) => day.slice(0, 7);

/** 266 € ; 1,45 € */
export const formatEuro = (amount) =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);

/** Tous les mois « AAAA-MM » de `first` à `last`, bornes comprises */
export function monthsBetween(first, last) {
  const months = [];
  const end = Temporal.PlainYearMonth.from(last);
  let month = Temporal.PlainYearMonth.from(first);
  while (Temporal.PlainYearMonth.compare(month, end) <= 0) {
    months.push(month.toString());
    month = month.add({ months: 1 });
  }
  return months;
}

export const monthlyTotals = (expenses, months) =>
  months.map((month) => ({ month, total: sumAmounts(expenses.filter((expense) => monthKey(expense.date) === month)) }));

/** Total et part de chaque catégorie présente, de la plus coûteuse à la moins coûteuse */
export function categoryTotals(expenses) {
  const total = sumAmounts(expenses);
  return [...new Set(expenses.map((expense) => expense.categorie))]
    .map((key) => {
      const amount = sumAmounts(expenses.filter((expense) => expense.categorie === key));
      return { key, total: amount, share: total ? Math.round((amount / total) * 100) : 0 };
    })
    .sort((a, b) => b.total - a.total);
}

/** `scope` : 'all', 'year' (`period` « AAAA ») ou 'month' (`period` « AAAA-MM ») */
export const expensesOfPeriod = (expenses, scope, period) =>
  scope === 'all' ? expenses : expenses.filter((expense) => expense.date.startsWith(period));

/** Ce qui reste à la fin de chaque mois : les campagnes ouvertes jusque-là, moins les dépenses faites jusque-là */
export function balanceByMonth(campaigns, expenses) {
  if (!campaigns.length) return [];
  const days = [...campaigns, ...expenses].map((item) => item.date).sort();
  return monthsBetween(monthKey(days[0]), monthKey(days.at(-1))).map((month) => {
    const raised = campaigns
      .filter((campaign) => monthKey(campaign.date) <= month)
      .reduce((total, campaign) => total + cents(campaign.montant), 0);
    const spent = cents(sumAmounts(expenses.filter((expense) => monthKey(expense.date) <= month)));
    return { month, balance: (raised - spent) / 100 };
  });
}

const PAYMENTS_PER_YEAR = { mois: 12, semestriel: 2, annuel: 1 };

export const yearlyCost = (cost) => cost.cout * (PAYMENTS_PER_YEAR[cost.periodicite] ?? 1);
