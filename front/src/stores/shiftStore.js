// Modification importante (2026-11-29) :
//  - une réponse en retard est ignorée : en changeant vite de mois, le calendrier ne peut plus afficher l'ancienne période ;
//  - la mise en forme d'un jour est sortie dans `utils/toDayEntry.js` (fonction pure) ;
//  - les écritures du planning (modification, affectation, retour à la vacation initiale, note du jour) sont des actions de ce
//    store : elles mettent le jour à jour elles-mêmes, aucun composant ne peut plus oublier la seconde étape ;
//  - le dictionnaire des jours est un `shallowRef` remplacé à chaque écriture (il l'était déjà) ;
//  - le code jamais appelé est supprimé (deux lectures utilisaient une variable qui n'existait pas), avec lui la dépendance
//    circulaire vers `demandStore`.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { shallowRef } from 'vue';
import { vacationService } from '@/services/vacationService';
import { planningModificationService } from '@/services/planningModificationService';
import { useAuthStore } from '@/stores/authStore';
import { useLatestRequest } from '@/composables/useLatestRequest';
import { dayKeyOfEntry, toDayEntry } from '@/utils/toDayEntry';

/**
 * Les vacations de l'utilisateur, jour par jour, pour la période affichée.
 * @module shiftStore
 */
export const useShiftStore = defineStore('shift', () => {
  const authStore = useAuthStore();

  // État : jour `YYYY-MM-DD` -> vacation. Toujours remplacé, jamais modifié sur place
  const persistentVacationsMap = shallowRef(new Map());
  const requests = useLatestRequest();

  // Lecture
  /** @param {{ startDate: string, endDate: string }} dates */
  async function fetchShiftsWithSubstitutions(dates) {
    const userId = authStore.userData.userId;
    if (!userId) return;

    await requests.run(
      () => vacationService.fetchVacationsOfUser(userId, dates),
      (entries) => {
        // Nouvelle map : évite de mélanger les vacations de l'agent précédent
        persistentVacationsMap.value = new Map(
          entries.filter(dayKeyOfEntry).map((entry) => [dayKeyOfEntry(entry), toDayEntry(entry, dayKeyOfEntry(entry))]),
        );
      },
    );
  }

  /** Remplace un jour par celui que le serveur vient de recalculer */
  function addEntry(entry, dateKey = dayKeyOfEntry(entry)) {
    if (!entry || !dateKey) return;
    persistentVacationsMap.value = new Map(persistentVacationsMap.value).set(dateKey, toDayEntry(entry, dateKey));
  }

  // Écritures : chacune renvoie la réponse du serveur, après avoir mis le jour à jour
  async function writeDay(dateKey, write) {
    const response = await write();
    const day = response?.userShift?.[0];
    if (day && !response.needsApproval) addEntry(day, dateKey);
    return response;
  }

  /** Une réponse `needsApproval` n'a rien écrit : à confirmer avec `confirmCreation` */
  const registerEntry = (payload) => writeDay(payload.date, () => planningModificationService.registerEntry(payload));

  const deleteAssignment = (dateKey) =>
    writeDay(dateKey, () => planningModificationService.deleteAssignment(authStore.userData.userId, dateKey));

  const restoreInitialShift = (dateKey) =>
    writeDay(dateKey, () => planningModificationService.undoMods(authStore.userData.userId, dateKey));

  const setDayComment = (dateKey, comment) =>
    writeDay(dateKey, () => planningModificationService.setDayComment(dateKey, comment));

  // Fin de session
  function clearAccountData() {
    requests.cancel();
    persistentVacationsMap.value = new Map();
  }

  return {
    persistentVacationsMap,
    fetchShiftsWithSubstitutions,
    addEntry,
    registerEntry,
    deleteAssignment,
    restoreInitialShift,
    setDayComment,
    clearAccountData,
  };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useShiftStore, import.meta.hot));
