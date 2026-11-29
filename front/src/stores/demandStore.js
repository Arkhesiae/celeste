// Modification importante (2026-11-29) :
//  - la réponse d'une période **remplace** cette période : une demande que le serveur ne renvoie plus (annulée, terminée)
//    disparaît de la liste (avant, la liste ne faisait que grossir) ;
//  - une annulation ou un désistement retire aussi les demandes annulées en cascade (le serveur renvoie leurs identifiants) ;
//  - les réponses en retard sur une même période, ou arrivées après la déconnexion, sont ignorées ;
//  - `fetchUpcomingDemands` relit « aujourd'hui + 1 an », la période de la page des demandes (le rechargement au retour sur la
//    fenêtre ne s'exécutait jamais : il lisait des dates que le store n'exposait pas) ;
//  - la recatégorisation qui suit une action ne peut plus produire d'erreur non gérée ;
//  - les listes filtrées partent de deux bases (`openDemands`, `isOwn`) au lieu de répéter les mêmes conditions, et celles que
//    rien n'affichait sont supprimées.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { computed, ref } from 'vue';
import { Temporal } from 'temporal-polyfill';
import { demandService } from '@/services/demandService';
import { ruleService } from '@/services/ruleService';
import { useAuthStore } from '@/stores/authStore';
import { useShiftStore } from '@/stores/shiftStore';
import { usePointStore } from '@/stores/pointStore';
import { useLatestRequest } from '@/composables/useLatestRequest';
import { posterDay } from '@/utils/dayFields.js';
import { sameDateKey, sameId, toDateKey } from '@/utils/dateKey';

// La règle de mailing lue il y a moins longtemps que cela vaut encore : le démarrage puis le calendrier demandent chacun leurs demandes
const MAILING_RULE_MAX_AGE_MS = 60 * 1000;
// Autour d'un jour qui change, les demandes à recatégoriser : les règles de repos portent sur une semaine
const RECATEGORIZE_RADIUS_DAYS = 6;

/**
 * Les demandes (remplacement, permutation ou les deux) : lecture par période, actions et listes filtrées.
 * @module demandStore
 */
export const useDemandStore = defineStore('demand', () => {
  const authStore = useAuthStore();
  const shiftStore = useShiftStore();
  const pointStore = usePointStore();

  // =============== ÉTAT ===============
  const demands = ref([]);
  const isMailingEnabled = ref(false);
  const requests = useLatestRequest();

  // =============== GETTERS ===============
  const userId = computed(() => authStore.userData.userId);
  const isOwn = (demand) => sameId(demand.posterId, userId.value);

  const knownDemands = computed(() => (userId.value ? demands.value : []));
  const openDemands = computed(() => knownDemands.value.filter((demand) => demand.status === 'open'));
  const acceptedDemands = computed(() => knownDemands.value.filter((demand) => demand.status === 'accepted'));

  const openOfType = (demandsList, type) => demandsList.filter((demand) => demand.type === type);
  const ownOpenDemands = computed(() => openDemands.value.filter(isOwn));
  const otherOpenDemands = computed(() => openDemands.value.filter((demand) => !isOwn(demand)));

  // ----- Les miennes, en attente -----
  const ownPendingTrueSwitches = computed(() => openOfType(ownOpenDemands.value, 'switch'));
  const ownPendingTrueSubstitutions = computed(() => openOfType(ownOpenDemands.value, 'substitution'));
  const ownPendingHybridSubstitutions = computed(() => openOfType(ownOpenDemands.value, 'hybrid'));

  // ----- Celles que je peux prendre -----
  const canTakeAsSwitch = (demand) => demand.canSwitch && demand.limit?.length === 1;

  const availableSwitches = computed(() => [
    ...openOfType(otherOpenDemands.value, 'hybrid').filter(canTakeAsSwitch),
    ...openOfType(otherOpenDemands.value, 'switch').filter(canTakeAsSwitch),
  ]);

  const availableSubstitutions = computed(() => [
    ...openOfType(otherOpenDemands.value, 'hybrid').filter((demand) => !demand.canSwitch && demand.limit?.length === 0),
    ...openOfType(otherOpenDemands.value, 'substitution').filter((demand) => demand.limit?.length === 0),
  ]);

  /** Celles des autres que je ne peux pas prendre */
  const otherDemands = computed(() => {
    const available = new Set([...availableSwitches.value, ...availableSubstitutions.value]);
    return otherOpenDemands.value.filter((demand) => !available.has(demand));
  });

  // ----- Acceptées -----
  const acceptedAsPoster = computed(() => acceptedDemands.value.filter(isOwn));
  const acceptedAsAccepter = computed(() =>
    acceptedDemands.value.filter((demand) => !isOwn(demand) && sameId(demand.accepterId, userId.value)),
  );

  const hasDemandOn = (list, date) => Boolean(date) && list.some((demand) => sameDateKey(posterDay(demand), date));
  const hasOwnPendingDemand = (date) => hasDemandOn(ownOpenDemands.value, date);
  const hasAcceptedAsPoster = (date) => hasDemandOn(acceptedAsPoster.value, date);

  // =============== LECTURES ===============
  let mailingRuleRead = { centerId: null, at: 0 };

  const checkMailingRule = async () => {
    try {
      const centerId = authStore.userData.centerId;
      const isFresh =
        mailingRuleRead.centerId === centerId && Date.now() - mailingRuleRead.at < MAILING_RULE_MAX_AGE_MS;
      if (centerId && !isFresh) {
        const rules = await ruleService.getAllRules(centerId);
        const mailingRule = rules.find((r) => r.name === 'Mailing administration');
        isMailingEnabled.value = mailingRule?.value?.enabled || false;
        mailingRuleRead = { centerId, at: Date.now() };
      }
    } catch (err) {
      console.error('Erreur lors de la vérification de la règle de mailing:', err);
    }
  };

  // La liste est modifiée sur place : ce qui la surveille (la carte de chaleur) n'est prévenu que par un remplacement voulu
  const upsert = (demand) => {
    const index = demands.value.findIndex((known) => known._id === demand._id);
    if (index === -1) demands.value.push(demand);
    else demands.value[index] = demand;
  };

  const removeDemands = (ids) => {
    const removed = new Set(ids.map(String));
    for (let index = demands.value.length - 1; index >= 0; index--) {
      if (removed.has(String(demands.value[index]._id))) demands.value.splice(index, 1);
    }
  };

  /** Le serveur renvoie toutes les demandes ouvertes ou acceptées de la période : les autres connues sur ces jours ont disparu */
  const replacePeriod = ({ startDate, endDate }, received) => {
    const receivedIds = new Set(received.map((demand) => demand._id));
    const isGone = (demand) => {
      const day = posterDay(demand);
      return day >= startDate && day <= endDate && !receivedIds.has(demand._id);
    };
    removeDemands(demands.value.filter(isGone).map((demand) => demand._id));
    received.forEach(upsert);
  };

  /** @param {{ startDate: string, endDate: string }} dates - jours `YYYY-MM-DD`, inclus */
  async function fetchAllDemands(dates) {
    await requests.run(
      async () => {
        await checkMailingRule();
        return demandService.fetchAndMarkAsSeen(dates);
      },
      (received) => replacePeriod(dates, received),
      `${dates.startDate}|${dates.endDate}`,
    );
  }

  /** Les demandes d'aujourd'hui à dans un an : celles de la page des demandes */
  function fetchUpcomingDemands() {
    const today = Temporal.Now.plainDateISO();
    return fetchAllDemands({ startDate: today.toString(), endDate: today.add({ years: 1 }).toString() });
  }

  /** Une demande (par exemple celle dont une autre dépend) : celle de la liste, sinon (terminée, hors période...) le serveur */
  const fetchDemand = async (demandId) =>
    demands.value.find((demand) => demand._id === demandId) ?? (await demandService.getDemand(demandId));

  /** Charge de demandes par jour (comptes), non conservée dans le store */
  const fetchDemandHeatmap = (centerId, dates) => demandService.fetchDemandHeatmap(centerId, dates);

  const checkUserShift = (date) => demandService.checkUserShift(date);

  /** Les demandes ouvertes des autres autour d'un jour, recatégorisées parce que mon planning a changé */
  async function recategorizeDemands(dateKey) {
    const day = Temporal.PlainDate.from(toDateKey(dateKey));
    const from = day.subtract({ days: RECATEGORIZE_RADIUS_DAYS }).toString();
    const to = day.add({ days: RECATEGORIZE_RADIUS_DAYS }).toString();
    const ids = otherOpenDemands.value
      .filter((demand) => posterDay(demand) >= from && posterDay(demand) <= to)
      .map((demand) => demand._id);
    if (!ids.length) return;

    const { categorizedDemands } = await demandService.recategorizeDemands(ids);
    categorizedDemands.forEach((updated) => {
      if (demands.value.some((demand) => demand._id === updated._id)) upsert(updated);
    });
  }

  // =============== ACTIONS ===============

  /** Mon planning après une action sur une demande : le jour, les demandes alentour, mes points. Rien ici ne fait échouer l'action */
  function applyOwnDay(day) {
    shiftStore.addEntry(day);
    if (day?.date) {
      recategorizeDemands(day.date).catch((error) => console.error('Erreur lors de la recatégorisation :', error));
    }
    return pointStore
      .fetchTransactions()
      .catch((error) => console.error('Erreur lors de la relecture des transactions :', error));
  }

  const createDemand = (demandData) =>
    requests.track(async () => {
      demands.value.push(await demandService.createDemand(demandData));
    });

  const cancelDemand = (demandId) =>
    requests.track(async () => {
      const response = await demandService.cancelDemand(demandId);
      removeDemands([demandId, ...(response.cancelledIds ?? [])]);
      shiftStore.addEntry(response.shift);
      await pointStore
        .fetchTransactions()
        .catch((error) => console.error('Erreur lors de la relecture des transactions :', error));
    });

  // Sans `confirm`, le serveur répond `{ needsApproval, warnings }` s'il a quelque chose à signaler : rien n'a changé
  const acceptDemand = (demandId, { confirm = false } = {}) =>
    requests.track(async () => {
      const response = await demandService.acceptDemand(demandId, confirm);
      if (response.needsApproval) return response;
      upsert(response.demand);
      await applyOwnDay(response.newShiftData);
    });

  async function swapShifts(demandId, { confirm = false } = {}) {
    const response = await demandService.swapShifts(demandId, confirm);
    if (response.needsApproval) return response;
    upsert(response.demand);
    await applyOwnDay(response.newShiftData);
  }

  async function unacceptDemand(demandId) {
    const response = await demandService.unacceptDemand(demandId);
    removeDemands(response.cancelledIds ?? []);
    upsert(response.demand);
    await applyOwnDay(response.newShiftData);
  }

  async function markInterest(demandId) {
    const response = await demandService.markInterest(demandId);
    await fetchUpcomingDemands().catch((error) => console.error('Erreur lors de la relecture des demandes :', error));
    return response;
  }

  async function consultDemand(demandId) {
    await demandService.consultDemand(demandId);
    const known = demands.value.find((demand) => demand._id === demandId);
    if (known) known.isNew = false;
  }

  async function sendAdminMail(demandId) {
    const response = await demandService.sendAdminMail(demandId);
    const known = demands.value.find((demand) => demand._id === demandId);
    if (known) known.mailStatus = 'sent';
    return response;
  }

  // Fin de session
  function clearAccountData() {
    requests.cancel();
    demands.value = [];
    isMailingEnabled.value = false;
    mailingRuleRead = { centerId: null, at: 0 };
  }

  return {
    // État
    demands,
    isMailingEnabled,
    loading: requests.isPending,
    // Getters
    ownPendingTrueSwitches,
    ownPendingTrueSubstitutions,
    ownPendingHybridSubstitutions,
    availableSwitches,
    availableSubstitutions,
    otherDemands,
    acceptedAsPoster,
    acceptedAsAccepter,
    hasOwnPendingDemand,
    hasAcceptedAsPoster,
    // Lectures
    fetchAllDemands,
    fetchUpcomingDemands,
    fetchDemand,
    fetchDemandHeatmap,
    checkUserShift,
    // Actions
    createDemand,
    cancelDemand,
    acceptDemand,
    swapShifts,
    unacceptDemand,
    markInterest,
    consultDemand,
    sendAdminMail,
    clearAccountData,
  };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useDemandStore, import.meta.hot));
