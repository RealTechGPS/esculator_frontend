import { useState } from 'react';
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import { Download, FileSpreadsheet, FileText, Loader2, Table2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/modules/shared/components/ui/button';
import {
  runTableExport,
  type ExportColumn,
  type ExportFormat,
  type ExportResult,
} from '@/modules/shared/utils/tableExport';

interface ExportMenuProps<T> {
  fileBase: string;
  title: string;
  subtitle?: string;
  sheetName?: string;
  columns: ExportColumn<T>[];
  getRows: () => Promise<ExportResult<T>> | ExportResult<T>;
  disabled?: boolean;
  label?: string;
  className?: string;
}

export function ExportMenu<T>({
  fileBase,
  title,
  subtitle,
  sheetName,
  columns,
  getRows,
  disabled = false,
  label = 'Export',
  className,
}: ExportMenuProps<T>) {
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const isExporting = exportingFormat !== null;

  const handleExport = async (fmt: ExportFormat) => {
    if (disabled || isExporting) return;
    setExportingFormat(fmt);
    try {
      const { rows, truncated } = await getRows();
      if (rows.length === 0) {
        toast.info('No rows available to export.');
        return;
      }

      await runTableExport(fmt, {
        fileBase,
        title,
        subtitle,
        sheetName,
        columns,
        rows,
      });

      if (truncated) {
        toast.info(`Export capped at ${rows.length.toLocaleString()} rows.`);
      }
    } catch {
      toast.error(`Unable to export ${fmt.toUpperCase()} right now.`);
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <DropdownMenuPrimitive.Root>
      <DropdownMenuPrimitive.Trigger asChild>
        <Button
          type="button"
          variant="default"
          size="sm"
          disabled={disabled || isExporting}
          className={className}
        >
          {isExporting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span>{isExporting ? 'Exporting...' : label}</span>
        </Button>
      </DropdownMenuPrimitive.Trigger>

      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content
          align="end"
          sideOffset={6}
          className="z-50 w-48 origin-top-right rounded-[10px] border border-[#E2E8F0] bg-white p-1.5 shadow-lg focus:outline-none data-[state=open]:animate-dropdown-in data-[state=closed]:animate-dropdown-out"
        >
          <DropdownMenuPrimitive.Item
            onSelect={() => void handleExport('csv')}
            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-sm font-medium text-slate-800 outline-none transition-colors hover:bg-emerald-50 hover:text-[#123B32] focus:bg-emerald-50 focus:text-[#123B32] cursor-pointer"
          >
            <Table2 className="h-4 w-4 text-slate-500" />
            <span>CSV (.csv)</span>
          </DropdownMenuPrimitive.Item>
          <DropdownMenuPrimitive.Item
            onSelect={() => void handleExport('xlsx')}
            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-sm font-medium text-slate-800 outline-none transition-colors hover:bg-emerald-50 hover:text-[#123B32] focus:bg-emerald-50 focus:text-[#123B32] cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>Excel (.xlsx)</span>
          </DropdownMenuPrimitive.Item>
          <DropdownMenuPrimitive.Item
            onSelect={() => void handleExport('pdf')}
            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-sm font-medium text-slate-800 outline-none transition-colors hover:bg-emerald-50 hover:text-[#123B32] focus:bg-emerald-50 focus:text-[#123B32] cursor-pointer"
          >
            <FileText className="h-4 w-4 text-red-600" />
            <span>PDF (.pdf)</span>
          </DropdownMenuPrimitive.Item>
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Root>
  );
}
