// Modification importante (2026-11-29) : les demandes sont lues avec Pinia Colada ; le store `demandStore` n'existe plus.
//  - **une seule liste**, d'une seule période : du 1er du mois précédent à dans un an, élargie quand le calendrier en sort. Il n'y
//    a plus de réponses à fusionner ni de demandes disparues à retirer à la main ;
//  - après une action, la liste est relue : les demandes annulées en cascade partent et les autres reviennent recatégorisées par
//    le serveur (plus de `recategorizeDemands`) ;
//  - la règle de mailing est une lecture comme les autres, fraîche une minute.
import { computed, shallowRef } from 'vue';
import { defineQuery, defineQueryOptions, useQuery, useQueryCache } from '@pinia/colada';
import { Temporal } from 'temporal-polyfill';
import { demandService } from '@/services/demandService';
import { ruleService } from '@/services/ruleService';
import { useAuthStore } from '@/stores/authStore';
import { firstLoad, KEYS, listOf, PLANNING_CHANGE, useWrite } from '@/queries/shared';
import { todayKey } from '@/queries/centers';
import { defaultPeriod } from '@/queries/planning';
import { posterDay } from '@/utils/dayFields.js';
import { sameDateKey } from '@/utils/dateKey';
import { sameId } from '@/utils/ids';

/** La période lue : du début de la période par défaut à dans un an, élargie à `shown` (jours `YYYY-MM-DD`) */
export function demandPeriod(shown = null) {
  const startDate = defaultPeriod().startDate;
  const endDate = Temporal.PlainDate.from(todayKey()).add({ years: 1 }).toString();
  return {
    startDate: shown && shown.startDate < startDate ? shown.startDate : startDate,
    endDate: shown && shown.endDate > endDate ? shown.endDate : endDate,
  };
}

/** Les demandes d'une période (la lecture les marque comme vues) */
export const demandListQuery = defineQueryOptions(({ userId, startDate, endDate }) => ({
  key: [...KEYS.demands, 'list', userId ?? '', startDate, endDate],
  query: () => demandService.fetchAndMarkAsSeen({ startDate, endDate }),
  enabled: !!userId,
}));

export const useDemands = defineQuery(() => {
  const authStore = useAuthStore();
  const shownPeriod = shallowRef(null);
  // Un `computed` : la lecture ne suit que la période, pas tout ce que `todayKey` lit
  const period = computed(() => demandPeriod(shownPeriod.value));
  const query = useQuery(() => ({
    ...demandListQuery({ userId: authStore.userData.userId, ...period.value }),
    placeholderData: (previous) => previous,
  }));
  const demands = listOf(query);
  /** Les jours que le calendrier affiche */
  const showPeriod = (dates) => (shownPeriod.value = dates);

  const userId = computed(() => authStore.userData.userId);
  const isOwn = (demand) => sameId(demand.posterId, userId.value);

  const openDemands = computed(() => demands.value.filter((demand) => demand.status === 'open'));
  const acceptedDemands = computed(() => demands.value.filter((demand) => demand.status === 'accepted'));

  const openOfType = (list, type) => list.filter((demand) => demand.type === type);
  /** Les miennes, en attente */
  const ownOpenDemands = computed(() => openDemands.value.filter(isOwn));
  const otherOpenDemands = computed(() => openDemands.value.filter((demand) => !isOwn(demand)));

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

  // Ce que j'ai à faire : mes permutations et les demandes que j'ai prises, par jour ; et les jours où l'on me remplace
  const ownUpcomingDemands = computed(() =>
    [...acceptedAsPoster.value.filter((demand) => demand.accepterShift), ...acceptedAsAccepter.value].sort((a, b) =>
      (posterDay(a) ?? '').localeCompare(posterDay(b) ?? ''),
    ),
  );
  const ownReplacedDemands = computed(() => acceptedAsPoster.value.filter((demand) => !demand.accepterShift));

  const hasDemandOn = (list, date) => Boolean(date) && list.some((demand) => sameDateKey(posterDay(demand), date));
  const hasOwnPendingDemand = (date) => hasDemandOn(ownOpenDemands.value, date);
  const hasAcceptedAsPoster = (date) => hasDemandOn(acceptedAsPoster.value, date);

  return {
    ...query,
    loading: firstLoad(query),
    demands,
    showPeriod,
    ownOpenDemands,
    availableSwitches,
    availableSubstitutions,
    otherDemands,
    acceptedAsPoster,
    acceptedAsAccepter,
    ownUpcomingDemands,
    ownReplacedDemands,
    hasOwnPendingDemand,
    hasAcceptedAsPoster,
  };
});

/** Vrai quand le centre envoie les demandes à l'administration par mail (règle « Mailing administration ») */
export function useMailingRule() {
  const authStore = useAuthStore();
  const query = useQuery(() => {
    const centerId = authStore.userData.centerId;
    return {
      key: [...KEYS.rules, centerId ?? ''],
      query: () => ruleService.getAllRules(centerId),
      enabled: !!centerId,
      staleTime: 60_000,
    };
  });
  const isMailingEnabled = computed(
    () => !!query.data.value?.find((rule) => rule.name === 'Mailing administration')?.value?.enabled,
  );
  return { isMailingEnabled };
}

/**
 * Les points face à une demande à publier ; `next` renvoie `{ date, cost }`, ou null tant qu'il n'y a rien à vérifier. Toujours relu :
 * le solde et les engagements changent sans que ce formulaire le sache
 */
export function usePointsForecast(next) {
  const authStore = useAuthStore();
  const query = useQuery(() => {
    const request = next();
    return {
      key: [...KEYS.demands, 'forecast', authStore.userData.userId ?? '', request?.date ?? '', request?.cost ?? 0],
      query: () => demandService.fetchPointsForecast(request.date, request.cost),
      enabled: !!request,
      staleTime: 0,
    };
  });
  return {
    forecast: computed(() => (next() ? query.data.value : undefined)),
    loading: firstLoad(query),
  };
}

export function useDemandActions() {
  const queryCache = useQueryCache();
  const { demands } = useDemands();
  const write = (action) => useWrite(action, PLANNING_CHANGE);
  const markInterest = useWrite((demandId) => demandService.markInterest(demandId), [KEYS.demands]);
  const sendAdminMail = useWrite((demandId) => demandService.sendAdminMail(demandId), [KEYS.demands]);

  return {
    createDemand: write((demandData) => demandService.createDemand(demandData)),
    cancelDemand: write((demandId) => demandService.cancelDemand(demandId)),
    // Sans `confirm`, le serveur répond `{ needsApproval, warnings }` s'il a quelque chose à signaler : rien n'a changé
    acceptDemand: write((demandId, { confirm = false } = {}) => demandService.acceptDemand(demandId, confirm)),
    swapShifts: write((demandId, { confirm = false } = {}) => demandService.swapShifts(demandId, confirm)),
    unacceptDemand: write((demandId) => demandService.unacceptDemand(demandId)),
    markInterest,
    sendAdminMail,
    /** Ouvrir une demande la marque vue : la liste est retouchée sur place, la relire marquerait aussi toutes les autres */
    async consultDemand(demandId) {
      await demandService.consultDemand(demandId);
      queryCache.setQueriesData({ key: [...KEYS.demands, 'list'], status: 'success' }, (list) =>
        list.map((demand) => (sameId(demand, demandId) ? { ...demand, isNew: false } : demand)),
      );
    },
    /** Une demande (par exemple celle dont une autre dépend) : celle de la liste, sinon (terminée, hors période...) le serveur */
    fetchDemand: async (demandId) =>
      demands.value.find((demand) => sameId(demand, demandId)) ?? (await demandService.getDemand(demandId)),
  };
}
