import { ChipGroup } from '@/components/ChipGroup';
import type { AssetFilter } from '@/features/portfolio/types';
import { ASSET_CLASS_ORDER, ASSET_CLASS_PLURAL_LABEL } from '@/utils';

interface AssetClassFilterProps {
  value: AssetFilter;
  onChange: (value: AssetFilter) => void;
  /** Tamanho dos botões; `xs` cabe em espaços estreitos, como o diálogo de transação. */
  size?: 'xs' | 'sm';
  /** Nome acessível do grupo de botões. */
  label?: string;
  className?: string;
}

const OPTIONS: { value: AssetFilter; label: string }[] = [
  { value: 'ALL', label: 'Todos' },
  ...ASSET_CLASS_ORDER.map((assetClass) => ({ value: assetClass, label: ASSET_CLASS_PLURAL_LABEL[assetClass] })),
];

/** Botões "Todos | Ações | FIIs | ETFs | BDRs | Cripto" para filtrar por classe de ativo. */
export function AssetClassFilter({ label = 'Filtrar por classe de ativo', ...props }: AssetClassFilterProps) {
  return <ChipGroup label={label} options={OPTIONS} {...props} />;
}
