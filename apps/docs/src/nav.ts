export interface NavPage {
  slug: string;
  title: string;
  /** Extra words for the nav search. */
  keywords?: string;
  advanced?: boolean;
  /** `full`: no sidebar or table of contents (landing page, playground). */
  layout?: 'full';
}

export interface NavSection {
  title: string;
  pages: NavPage[];
}

export const nav: NavSection[] = [
  {
    title: 'Getting Started',
    pages: [
      { slug: '', title: 'Overview', keywords: 'features kitchen sink demo', layout: 'full' },
      { slug: 'getting-started', title: 'Getting Started', keywords: 'install tailwind css nextjs setup' },
      { slug: 'playground', title: 'Playground', keywords: 'try toggles code generator' },
    ],
  },
  {
    title: 'Features',
    pages: [
      { slug: 'features/sorting', title: 'Sorting', keywords: 'multi sort server' },
      { slug: 'features/filtering', title: 'Filtering', keywords: 'text number date set quick search global' },
      { slug: 'features/row-selection', title: 'Row Selection', keywords: 'checkbox select all pages' },
      { slug: 'features/virtualization', title: 'Virtualization', keywords: 'performance 100k rows columns' },
      { slug: 'features/infinite-scroll', title: 'Infinite Scroll', keywords: 'fetchPage pagination react query cursor' },
      { slug: 'features/tree-data', title: 'Tree Data', keywords: 'hierarchy nested children parent path org chart file system expand' },
      { slug: 'features/grouped-columns', title: 'Grouped Columns', keywords: 'parent sub columns header groups' },
      { slug: 'features/cell-range', title: 'Cell Range & Clipboard', keywords: 'copy excel tsv' },
      { slug: 'features/export', title: 'Export', keywords: 'csv excel xlsx download' },
      { slug: 'features/header-menu', title: 'Header Menu', keywords: 'context menu column menu' },
      { slug: 'features/drag-and-drop', title: 'Drag & Drop', keywords: 'reorder move columns dnd' },
      { slug: 'features/resizing', title: 'Resizing', keywords: 'autosize width' },
      { slug: 'features/pinning', title: 'Pinning', keywords: 'freeze sticky columns' },
      { slug: 'features/alignment', title: 'Alignment', keywords: 'left center right' },
      { slug: 'features/sidebar', title: 'Columns Sidebar', keywords: 'tool panel visibility' },
      { slug: 'features/persistence', title: 'Config Persistence', keywords: 'save layout undo redo localStorage' },
      { slug: 'features/saved-views', title: 'Saved Views', keywords: 'views layouts' },
      { slug: 'features/error-handling', title: 'Error Handling', keywords: 'error boundary retry' },
      { slug: 'advanced/cell-editing', title: 'Cell Editing', advanced: true, keywords: 'edit editors validation paste' },
      { slug: 'advanced/row-grouping', title: 'Row Grouping & Aggregation', advanced: true, keywords: 'group by sum totals' },
      { slug: 'advanced/master-detail', title: 'Master-Detail', advanced: true, keywords: 'expand detail nested grid' },
    ],
  },
  {
    title: 'Customization',
    pages: [
      { slug: 'theming', title: 'Theming', keywords: 'material antd bootstrap chakra shadcn dark mode density tokens' },
      { slug: 'features/i18n-rtl', title: 'i18n & RTL', keywords: 'locale translation arabic hebrew' },
      { slug: 'hotkeys', title: 'Hotkeys', keywords: 'keyboard shortcuts' },
      { slug: 'headless', title: 'Headless', keywords: 'useDataGrid custom markup' },
    ],
  },
  {
    title: 'API Reference',
    pages: [
      { slug: 'api/props', title: 'Props' },
      { slug: 'api/column-def', title: 'ColumnDef & meta', keywords: 'columns meta align filterType' },
      { slug: 'api/events', title: 'Events', keywords: 'callbacks onRowClick onConfigChange' },
      { slug: 'api/ref', title: 'Ref methods', keywords: 'imperative getConfig exportData' },
      { slug: 'api/config', title: 'GridConfig schema', keywords: 'version migrate persistence' },
      { slug: 'api/storage', title: 'Storage adapter', keywords: 'localStorage api backend' },
    ],
  },
  {
    title: 'Examples',
    pages: [
      { slug: 'recipes', title: 'Recipes', keywords: 'url graphql rest websocket modal' },
    ],
  },
  {
    title: 'Guides',
    pages: [
      { slug: 'performance', title: 'Performance', keywords: 'benchmark fps' },
      { slug: 'contributing', title: 'Contributing & Support', keywords: 'bugs issues reproduction' },
      { slug: 'changelog', title: 'Changelog', keywords: 'releases versions' },
      { slug: 'versioning', title: 'Versioning & Upgrading', keywords: 'semver deprecated breaking migration 1.0 rename' },
    ],
  },
];

export const allPages = nav.flatMap((s) => s.pages);
