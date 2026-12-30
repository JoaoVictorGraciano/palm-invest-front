import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ChipGroupProps<T extends string | number> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  /** Nome acessível do grupo de botões. */
  label: string;
  /** Tamanho dos botões; `xs` cabe em espaços estreitos, como o diálogo de transação. */
  size?: 'xs' | 'sm';
  className?: string;
}

/** Grupo de botões de escolha única, usado nos filtros. */
export function ChipGroup<T extends string | number>({
  value,
  options,
  onChange,
  label,
  size = 'sm',
  className,
}: ChipGroupProps<T>) {
  return (
    <div role="group" aria-label={label} className={cn('flex flex-wrap gap-2', className)}>
      {options.map((option) => (
        <Button
          key={option.value}
          // `type="button"`: dentro de um formulário, o padrão seria enviar o formulário.
          type="button"
          size={size}
          variant={value === option.value ? 'default' : 'outline'}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}
