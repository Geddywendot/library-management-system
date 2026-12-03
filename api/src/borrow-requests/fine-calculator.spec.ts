import { calculateFine } from './fine-calculator';

describe('calculateFine', () => {
  it('returns 0 when returned on time or early', () => {
    const dueDate = new Date('2026-12-10T12:00:00.000Z');
    const onTimeReturn = new Date('2026-12-10T12:00:00.000Z');
    const earlyReturn = new Date('2026-12-08T09:00:00.000Z');

    expect(calculateFine(dueDate, onTimeReturn, 1.5)).toBe(0);
    expect(calculateFine(dueDate, earlyReturn, 1.5)).toBe(0);
  });

  it('computes the fine accurately for late returns', () => {
    const dueDate = new Date('2026-12-10T12:00:00.000Z');
    const threeDaysLate = new Date('2026-12-13T12:00:00.000Z');
    const partialDayLate = new Date('2026-12-11T13:00:00.000Z');

    expect(calculateFine(dueDate, threeDaysLate, 2)).toBe(6);
    expect(calculateFine(dueDate, partialDayLate, 1.5)).toBe(3);
  });

  it('throws on invalid dates or negative ratePerDay', () => {
    const dueDate = new Date('2026-12-10T12:00:00.000Z');
    const returnDate = new Date('2026-12-11T12:00:00.000Z');

    expect(() => calculateFine(new Date('invalid'), returnDate, 1)).toThrow(RangeError);
    expect(() => calculateFine(dueDate, returnDate, -1)).toThrow(RangeError);
  });
});
