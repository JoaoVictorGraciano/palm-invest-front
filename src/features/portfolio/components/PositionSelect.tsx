import { useId } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const TODAY = 'hoje';

interface PositionSelectProps {
  /** Ano da posição em 31/12, ou `null` para a posição de hoje. */
  value: number | null;
  /** Anos passados com transação, do mais recente ao mais antigo. */
  years: number[];
  onChange: (year: number | null) => void;
}

/** "Posição em": hoje ou 31/12 de um ano passado. */
export function PositionSelect({ value, years, onChange }: PositionSelectProps) {
  const labelId = useId();

  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      <span id={labelId}>Posição em</span>
      <Select
        value={value === null ? TODAY : String(value)}
        onValueChange={(next) => onChange(next === TODAY ? null : Number(next))}
      >
        <SelectTrigger aria-labelledby={labelId} className="min-w-32 text-foreground">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" align="end">
          <SelectItem value={TODAY}>Hoje</SelectItem>
          {years.map((year) => (
            <SelectItem key={year} value={String(year)}>
              31/12/{year}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
