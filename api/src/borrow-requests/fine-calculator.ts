const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Calculates the overdue fine for a returned book.
 * Returns 0 if returned on or before the due date.
 * Any partial day past the due date counts as a full overdue day.
 */
export function calculateFine(
  dueDate: Date,
  returnDate: Date,
  ratePerDay = 1,
): number {
  if (Number.isNaN(dueDate.getTime()) || Number.isNaN(returnDate.getTime())) {
    throw new RangeError('dueDate and returnDate must be valid Date instances');
  }
  if (ratePerDay < 0 || !Number.isFinite(ratePerDay)) {
    throw new RangeError('ratePerDay must be a non-negative finite number');
  }

  const diffMs = returnDate.getTime() - dueDate.getTime();
  if (diffMs <= 0) {
    return 0;
  }

  const daysLate = Math.ceil(diffMs / MS_PER_DAY);
  return Math.round(daysLate * ratePerDay * 100) / 100;
}
