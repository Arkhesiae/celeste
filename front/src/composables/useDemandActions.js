import { ref } from 'vue';
import { posterDay } from '@/utils/dayFields.js';
import { useSnackbarStore } from '@/stores/snackbarStore.js';
import { demandService } from '@/services/demandService';
import { useDemandActions as useDemandWrites } from '@/queries/demands';

export function useDemandActions() {
  const snackbarStore = useSnackbarStore();
  const { acceptDemand, swapShifts, cancelDemand, unacceptDemand } = useDemandWrites();

  const showDemandDetailsModal = ref(false);
  const selectedDemand = ref(null);
  const showConfirmationDialog = ref(false);
  const dialogText = ref('');
  const dialogTitle = ref('Confirmation');
  const dialogOption = ref('');
  const userHasShift = ref(false);
  const canSwitch = ref(false);
  const loading = ref({ confirm: false });

  const openDemandDetails = (demand) => {
    selectedDemand.value = demand;
    showDemandDetailsModal.value = true;
  };

  const handleReplacement = async (demand) => {
    try {
      const response = await demandService.checkUserShift(posterDay(demand));
      userHasShift.value = response.hasShift;
      canSwitch.value = demand.canSwitch;
      selectedDemand.value = demand;
      dialogOption.value = 'accept';
      dialogTitle.value = 'Confirmation de remplacement';
      // Ce qu'il faut savoir (vacation déjà tenue, points, règles de travail...) vient du serveur, après cette confirmation
      dialogText.value = 'Êtes-vous sûr de vouloir accepter ce remplacement ?';
      showConfirmationDialog.value = true;
    } catch (error) {
      snackbarStore.showNotification(
        'Erreur lors de la vérification des shifts',
        'onError',
        'mdi-alert-circle-outline',
      );
      console.error('Erreur lors de la vérification des shifts:', error);
    }
  };

  // Le serveur signale sans empêcher (règles de travail, entrée posée, dispo, jour facultatif) : la fenêtre le montre,
  // et « Accepter quand même » renvoie la même acceptation, confirmée
  const pendingMode = ref('replacement');
  const warnings = ref([]);

  const MODES = {
    replacement: {
      send: (id, options) => acceptDemand(id, options),
      done: ['Remplacement accepté', 'onRemplacement', 'mdi-account-arrow-left-outline'],
      failed: "Erreur lors de l'acceptation du remplacement : ",
    },
    switch: {
      send: (id, options) => swapShifts(id, options),
      done: ['Permutation acceptée', 'onRemplacement', 'mdi-swap-horizontal'],
      failed: "Erreur lors de l'échange des shifts : ",
    },
  };

  const sendAcceptance = async (mode, { confirm = false } = {}) => {
    loading.value.confirm = true;
    try {
      const result = await MODES[mode].send(selectedDemand.value._id, { confirm });
      if (result?.needsApproval) {
        pendingMode.value = mode;
        dialogOption.value = 'warnings';
        dialogTitle.value = 'À savoir avant d’accepter';
        warnings.value = result.warnings;
        dialogText.value = '';
        return;
      }
      snackbarStore.showNotification(...MODES[mode].done);
      showConfirmationDialog.value = false;
      showDemandDetailsModal.value = false;
    } catch (error) {
      snackbarStore.showNotification(MODES[mode].failed + error.message, 'onError', 'mdi-alert-circle-outline');
      console.error(MODES[mode].failed, error);
    } finally {
      loading.value.confirm = false;
    }
  };

  const handleConfirmAccept = () => sendAcceptance('replacement');
  const handleConfirmDespiteWarnings = () => sendAcceptance(pendingMode.value, { confirm: true });

  const handleSwitch = (demand) => {
    const d = demand ?? selectedDemand.value;
    if (!d?.canSwitch) return;
    selectedDemand.value = d;
    dialogOption.value = 'switch';
    dialogTitle.value = 'Confirmation de permutation';
    dialogText.value = 'Êtes-vous sûr de vouloir accepter cette permutation ?';
    showConfirmationDialog.value = true;
  };

  const handleConfirmSwitch = () => sendAcceptance('switch');

  const handleCancel = (demand) => {
    if (demand?._id) selectedDemand.value = demand;
    dialogText.value = 'Êtes-vous sûr de vouloir supprimer cette demande ?';
    dialogOption.value = 'cancel';
    dialogTitle.value = 'Confirmation de suppression';
    showConfirmationDialog.value = true;
  };

  const handleWithdraw = (demand) => {
    if (demand?._id) selectedDemand.value = demand;
    dialogText.value = 'Êtes-vous sûr de vouloir vous désister de cette demande ?';
    dialogOption.value = 'withdraw';
    dialogTitle.value = 'Confirmation de désistement';
    showConfirmationDialog.value = true;
  };

  const handleConfirmAction = async () => {
    loading.value.confirm = true;
    try {
      if (dialogOption.value === 'cancel') {
        await cancelDemand(selectedDemand.value._id);
        snackbarStore.showNotification('Demande supprimée', 'success', 'mdi-delete');
      } else {
        await unacceptDemand(selectedDemand.value._id);
        snackbarStore.showNotification('Désistement enregistré', 'success', 'mdi-account-minus');
      }
      showConfirmationDialog.value = false;
      showDemandDetailsModal.value = false;
    } catch (error) {
      console.error('Erreur lors de la confirmation:', error);
      snackbarStore.showNotification("Erreur lors de l'action", 'onError', 'mdi-alert');
    } finally {
      loading.value.confirm = false;
    }
  };

  return {
    // State
    showDemandDetailsModal,
    selectedDemand,
    showConfirmationDialog,
    dialogText,
    dialogTitle,
    dialogOption,
    userHasShift,
    canSwitch,
    loading,
    warnings,
    // Actions
    openDemandDetails,
    handleReplacement,
    handleConfirmAccept,
    handleSwitch,
    handleConfirmSwitch,
    handleConfirmDespiteWarnings,
    handleCancel,
    handleWithdraw,
    handleConfirmAction,
  };
}
