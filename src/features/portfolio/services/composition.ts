import type { AssetHolding } from '@/features/portfolio/types';
import type { Asset } from '@/types';

/** Fatia de um ativo no gráfico de composição. */
export interface CompositionSlice {
  name: string;
  value: number;
}

function toSlices(slices: CompositionSlice[]): CompositionSlice[] {
  return slices.filter((slice) => slice.value > 0).sort((a, b) => b.value - a.value);
}

/** Composição pelo valor de mercado atual, do maior para o menor. */
export function compositionByValue(assets: Asset[]): CompositionSlice[] {
  return toSlices(assets.map((asset) => ({ name: asset.ticker, value: asset.quantity * asset.currentPrice })));
}

/** Composição pelo custo da posição (quantidade × custo médio), do maior para o menor. */
export function compositionByCost(holdings: AssetHolding[]): CompositionSlice[] {
  return toSlices(holdings.map((holding) => ({ name: holding.ticker, value: holding.quantity * holding.averageCost })));
}
