import { Temporal } from 'temporal-polyfill';
import { todayInCenter } from '@/queries/centers';

export function useCalendarNavigation() {
  const today = Temporal.PlainDate.from(todayInCenter());

  const selectedMonth = ref(today.month); // 1-based
  const selectedYear = ref(today.year);

  const navigateMonth = (direction) => {
    const current = Temporal.PlainDate.from({
      year: selectedYear.value,
      month: selectedMonth.value,
      day: 1,
    });

    const next = current.add({ months: direction });

    selectedMonth.value = next.month;
    selectedYear.value = next.year;
  };

  const goToToday = () => {
    const { month, year } = Temporal.PlainDate.from(todayInCenter());
    selectedMonth.value = month;
    selectedYear.value = year;
  };

  return {
    selectedMonth,
    selectedYear,
    navigateMonth,
    goToToday,
  };
}
