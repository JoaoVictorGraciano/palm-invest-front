import { useCallback, useState } from 'react';
import { readStorage, writeStorage } from '@/lib/storage';
import { DEFAULT_HISTORY_FILTERS } from '@/features/portfolio/services/history-filter';
import type { HistoryFilters } from '@/features/portfolio/services/history-filter';
import { TRANSACTION_TYPE } from '@/features/portfolio/types';
import { ASSET_CLASS } from '@/types';

const STORAGE_KEY = 'palm-invest:history-filters';

const VALID_CLASSES = new Set<unknown>(['ALL', ...Object.values(ASSET_CLASS)]);
const VALID_TYPES = new Set<unknown>(['ALL', ...Object.values(TRANSACTION_TYPE)]);

/** Cada valor salvo é conferido; o que não for válido volta para "Todos". */
function readFilters(): HistoryFilters {
  const stored = readStorage<unknown>(STORAGE_KEY, null);
  if (!stored || typeof stored !== 'object') return DEFAULT_HISTORY_FILTERS;
  const { year, assetClass, type } = stored as Record<keyof HistoryFilters, unknown>;

  return {
    year: Number.isInteger(year) ? (year as number) : 'ALL',
    assetClass: VALID_CLASSES.has(assetClass) ? (assetClass as HistoryFilters['assetClass']) : 'ALL',
    type: VALID_TYPES.has(type) ? (type as HistoryFilters['type']) : 'ALL',
  };
}

/** Filtros do histórico, lembrados neste navegador. Começam em "Todos". */
export function useRememberedHistoryFilters(): [HistoryFilters, (filters: HistoryFilters) => void] {
  const [filters, setFilters] = useState<HistoryFilters>(readFilters);

  const change = useCallback((next: HistoryFilters) => {
    writeStorage(STORAGE_KEY, next);
    setFilters(next);
  }, []);

  return [filters, change];
}
