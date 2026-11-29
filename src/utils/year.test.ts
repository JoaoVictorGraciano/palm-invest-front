import { describe, expect, it } from 'vitest';
import { distinctYears, endOfYear, yearOf } from '@/utils';

describe('yearOf', () => {
  it('lê o ano do texto, sem fuso: a virada do ano não muda de lado', () => {
    expect(yearOf('2025-12-31T23:59:59')).toBe(2025);
    expect(yearOf('2026-01-01T00:00:00')).toBe(2026);
    expect(yearOf('2026-01-01')).toBe(2026);
  });

  it('devolve null para um texto que não é data', () => {
    expect(yearOf('')).toBeNull();
    expect(yearOf('ontem')).toBeNull();
  });
});

describe('distinctYears', () => {
  it('devolve só os anos que existem, do mais recente ao mais antigo', () => {
    expect(distinctYears(['2023-05-01T10:00:00', '2026-01-01T00:00:00', '2023-12-31T23:59:59', ''])).toEqual([
      2026, 2023,
    ]);
  });
});

describe('endOfYear', () => {
  it('é 31/12 às 23:59:59', () => {
    expect(endOfYear(2025)).toBe('2025-12-31T23:59:59');
  });
});
