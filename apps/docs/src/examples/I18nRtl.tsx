import { DataGrid, type GridLocale } from '@normanaranez/react-gridwise';
import { personColumns } from './columns';
import { people } from './mockApi';

const data = people(300);

// Override any string; `code` drives number and date formatting.
const ar: Partial<GridLocale> = {
  code: 'ar-EG',
  searchPlaceholder: 'ابحث في كل الأعمدة…',
  noRows: 'لا توجد صفوف',
  export: 'تصدير',
  rowsCount: (shown, total) => `${shown.toLocaleString('ar-EG')} من ${total?.toLocaleString('ar-EG') ?? '؟'} صف`,
};

// In RTL, pinned-left columns sit on the right edge, arrow keys are mirrored,
// and resize handles flip sides.
export default function I18nRtl() {
  return (
    <DataGrid
      columns={personColumns}
      data={data}
      getRowId={(r) => r.id}
      height={420}
      dir="rtl"
      locale={ar}
      initialConfig={{ columnPinning: { left: ['firstName'], right: [] } }}
    />
  );
}
