import * as React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const Table = React.forwardRef<
  HTMLTableElement,
  React.TableHTMLAttributes<HTMLTableElement> & { density?: 'compact' | 'comfortable' }
>(({ className, density = 'comfortable', ...props }, ref) => (
  <div className="ops-scrollbar relative w-full overflow-x-auto">
    <table
      ref={ref}
      data-density={density}
      className={cn('w-full caption-bottom border-collapse text-left text-table-cell', className)}
      {...props}
    />
  </div>
));
Table.displayName = 'Table';

const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead
    ref={ref}
    className={cn('border-b border-border-default bg-surface-subtle/70', className)}
    {...props}
  />
));
TableHeader.displayName = 'TableHeader';

const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody ref={ref} className={cn('divide-y divide-border-subtle bg-surface', className)} {...props} />
));
TableBody.displayName = 'TableBody';

export interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  selected?: boolean;
  interactive?: boolean;
}

const TableRow = React.forwardRef<HTMLTableRowElement, TableRowProps>(
  ({ className, selected, interactive, ...props }, ref) => (
    <tr
      ref={ref}
      data-state={selected ? 'selected' : undefined}
      className={cn(
        'transition-colors',
        interactive && 'cursor-pointer hover:bg-surface-subtle/80 focus-visible:bg-surface-subtle',
        selected && 'bg-primary-subtle/70 hover:bg-primary-subtle',
        className,
      )}
      {...props}
    />
  ),
);
TableRow.displayName = 'TableRow';

const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <th
    ref={ref}
    className={cn(
      'h-9 whitespace-nowrap px-3.5 text-left align-middle text-table-header uppercase text-fg-muted',
      className,
    )}
    {...props}
  />
));
TableHead.displayName = 'TableHead';

export interface SortableTableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  sortDirection: 'asc' | 'desc' | false;
  onSort: () => void;
  children: React.ReactNode;
}

function SortableTableHead({
  sortDirection,
  onSort,
  children,
  className,
  ...props
}: SortableTableHeadProps) {
  const ariaSort =
    sortDirection === 'asc' ? 'ascending' : sortDirection === 'desc' ? 'descending' : 'none';

  return (
    <TableHead aria-sort={ariaSort} className={className} {...props}>
      <button
        type="button"
        onClick={onSort}
        className={cn(
          'inline-flex items-center gap-1 uppercase tracking-[0.04em] transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus rounded-sm',
          sortDirection && 'text-fg',
        )}
      >
        <span>{children}</span>
        {sortDirection === 'asc' ? (
          <ArrowUp className="h-3 w-3 text-primary" aria-hidden="true" />
        ) : sortDirection === 'desc' ? (
          <ArrowDown className="h-3 w-3 text-primary" aria-hidden="true" />
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-50" aria-hidden="true" />
        )}
      </button>
    </TableHead>
  );
}

const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <td ref={ref} className={cn('px-3.5 py-2.5 align-middle text-fg', className)} {...props} />
));
TableCell.displayName = 'TableCell';

const TableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.HTMLAttributes<HTMLTableCaptionElement>
>(({ className, ...props }, ref) => (
  <caption ref={ref} className={cn('mt-3 text-caption text-fg-muted', className)} {...props} />
));
TableCaption.displayName = 'TableCaption';

export { Table, TableHeader, TableBody, TableRow, TableHead, SortableTableHead, TableCell, TableCaption };
