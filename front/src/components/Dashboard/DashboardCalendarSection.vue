<template>
  <div ref="calendarCard" class="mb-10">
    <CalendarHeader
      :selected-month="selectedMonth"
      :selected-year="selectedYear"
      @navigate-month="calendarMonth?.slideBy($event)"
      @go-to-today="goToToday"
    />

    <CalendarMonth
      ref="calendarMonth"
      :calendar-days="calendarDays"
      :previous-days="previousDays"
      :next-days="nextDays"
      :selected-date="selectedDate"
      :flagged-days="flaggedDays"
      @update:selected-date="handleSelectDate"
      @move="navigateMonth"
    />

    <PlanningIssues
      class="mt-4"
      :ready="issuesReady"
      :types="issueTypes"
      :selected="selectedIssue"
      @toggle="toggleIssue"
    />
  </div>

  <v-bottom-sheet
    :model-value="showBottomSheet"
    inset
    scrim="true"
    class="safe-area-bottom"
    @update:model-value="onBottomSheetClose"
  >
    <CalendarPanel
      v-if="selectedDate"
      :selected-date="selectedDate"
      @open-rempla-dialog="openDemandForm"
      @open-drawer="handleOpenDrawer"
      @cancel="emit('cancel-demand', $event)"
      @withdraw="emit('withdraw-demand', $event)"
    />
  </v-bottom-sheet>

  <DemandForm
    v-model="showDemandForm"
    :dialog-mode="dialogMode"
    :date="selectedDate"
    :selected-shift="selectedVacation"
  />

  <!-- Drawers -->
  <UnifiedDrawer
    :model-value="showDrawer"
    :selected-date="selectedDate"
    @update:model-value="showDrawer = $event"
    @handle-replacement="emit('replace-demand', $event)"
    @handle-switch="emit('switch-demand', $event)"
    @open-details="emit('open-demand', $event)"
  />
</template>

<script setup>
import { useCalendar } from '@/composables/useCalendar';
import { useCalendarNavigation } from '@/composables/useCalendarNavigation';
import { useCalendarData } from '@/composables/useCalendarData';
import { usePlanningIssues } from '@/composables/usePlanningIssues';
import { useShifts } from '@/queries/planning';
import { toDateKey } from '@/utils/dateKey';

const DIALOG_MODES = {
  REMPLACEMENT: 'replacement',
  SWITCH: 'switch',
};

// Les actions sur une demande sont traitées par la page, qui porte les fenêtres de détail et de confirmation (`DemandDependencies`)
const emit = defineEmits(['open-demand', 'replace-demand', 'switch-demand', 'cancel-demand', 'withdraw-demand']);

const dialogMode = ref(DIALOG_MODES.REMPLACEMENT);
const showBottomSheet = ref(false);
const showDrawer = ref(false);
const selectedDate = ref(null);
const showDemandForm = ref(false);

const { shiftsByDay } = useShifts();

const { selectedMonth, selectedYear, navigateMonth, goToToday } = useCalendarNavigation();

const calendarMonth = ref(null);
const { calendarDays, previousDays, nextDays } = useCalendar(selectedYear, selectedMonth);
useCalendarData(
  calendarDays,
  computed(() => ({ previousDays: previousDays.value, nextDays: nextDays.value })),
);

const {
  ready: issuesReady,
  types: issueTypes,
  selected: selectedIssue,
  flaggedDays,
  toggle: toggleIssue,
} = usePlanningIssues(selectedYear, selectedMonth);

const vacationsOfUser = computed(() => {
  return shiftsByDay.value;
});

const selectedVacation = computed(() => {
  if (!selectedDate.value) return null;

  const v = vacationsOfUser.value.get(selectedDate.value.toString());
  return v
    ? { shift: v.shiftData?.shift, teamObject: v.shiftData?.team, selectedVariation: v.shiftData?.selectedVariation }
    : null;
});

const onBottomSheetClose = (isOpen) => {
  if (!isOpen) {
    showBottomSheet.value = false;
    selectedDate.value = null;
  }
};

const handleSelectDate = (dateStr) => {
  if (dateStr) {
    selectedDate.value = toDateKey(dateStr) ?? dateStr;
    showBottomSheet.value = true;
  } else {
    showBottomSheet.value = false;
    selectedDate.value = null;
  }
};

const openDemandForm = (mode) => {
  dialogMode.value = mode;
  showDemandForm.value = true;
};

const handleOpenDrawer = (type) => {
  showDrawer.value = true;
};
</script>

<style scoped>
.v-card-dashboard {
  background: rgba(var(--v-theme-background), 0.4);
}

</style>
