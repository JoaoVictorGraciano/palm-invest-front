import { ChipGroup } from '@/components/ChipGroup';
import { AssetClassFilter } from '@/features/portfolio/components/AssetClassFilter';
import type { HistoryFilters } from '@/features/portfolio/services/history-filter';
import { TRANSACTION_TYPE } from '@/features/portfolio/types';

interface HistoryFilterBarProps {
  filters: HistoryFilters;
  /** Anos com transações, do mais recente ao mais antigo. */
  years: number[];
  onChange: (filters: HistoryFilters) => void;
}

const TYPE_OPTIONS: { value: HistoryFilters['type']; label: string }[] = [
  { value: 'ALL', label: 'Todos' },
  { value: TRANSACTION_TYPE.BUY, label: 'Compra' },
  { value: TRANSACTION_TYPE.SELL, label: 'Venda' },
];

/** Filtros de ano, classe e tipo do histórico; combinam entre si. */
export function HistoryFilterBar({ filters, years, onChange }: HistoryFilterBarProps) {
  const yearOptions: { value: HistoryFilters['year']; label: string }[] = [
    { value: 'ALL', label: 'Todos' },
    ...years.map((year) => ({ value: year, label: String(year) })),
  ];

  const rows = [
    {
      title: 'Ano',
      control: (
        <ChipGroup
          label="Filtrar por ano"
          value={filters.year}
          options={yearOptions}
          onChange={(year) => onChange({ ...filters, year })}
        />
      ),
    },
    {
      title: 'Classe',
      control: (
        <AssetClassFilter value={filters.assetClass} onChange={(assetClass) => onChange({ ...filters, assetClass })} />
      ),
    },
    {
      title: 'Tipo',
      control: (
        <ChipGroup
          label="Filtrar por tipo de transação"
          value={filters.type}
          options={TYPE_OPTIONS}
          onChange={(type) => onChange({ ...filters, type })}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      {rows.map((row) => (
        <div key={row.title} className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <span className="w-14 shrink-0 text-sm text-muted-foreground" aria-hidden="true">
            {row.title}
          </span>
          {row.control}
        </div>
      ))}
    </div>
  );
}
