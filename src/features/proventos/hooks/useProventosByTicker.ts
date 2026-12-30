import { useMemo } from 'react';
import { useProventos } from '@/features/proventos/hooks/useProventos';
import type { Provento } from '@/features/proventos/types';

/** Total líquido recebido por ticker, somando todos os proventos da lista. */
export function sumNetByTicker(proventos: Provento[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const provento of proventos) {
    totals.set(provento.ticker, (totals.get(provento.ticker) ?? 0) + provento.valorLiquido);
  }
  return totals;
}

/**
 * Proventos líquidos recebidos por ativo, de todos os anos ou só de `year`.
 * Fica `undefined` enquanto carrega ou se a API falhar: a carteira mostra "—"
 * em vez de um zero enganoso. Ao trocar de ano, os dados do ano anterior
 * (`placeholderData`) não são usados.
 */
export function useProventosByTicker(year?: number): ReadonlyMap<string, number> | undefined {
  const { data, isPlaceholderData } = useProventos(year);
  return useMemo(() => (data && !isPlaceholderData ? sumNetByTicker(data) : undefined), [data, isPlaceholderData]);
}
