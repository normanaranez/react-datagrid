import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import mdx from '@mdx-js/rollup'
import rehypeShiki from '@shikijs/rehype'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import rehypeSlug from 'rehype-slug'
import remarkGfm from 'remark-gfm'
import { defineConfig } from 'vite'

const lib = (p: string) => fileURLToPath(new URL(`../../packages/datagrid/src/${p}`, import.meta.url))

const libVersion: string = JSON.parse(
  readFileSync(new URL('../../packages/datagrid/package.json', import.meta.url), 'utf8'),
).version

// The docs consume the library's source directly so edits hot-reload.
export default defineConfig({
  base: process.env.DOCS_BASE ?? '/',
  // Shown in the docs header; always matches the library's package.json.
  define: { __LIB_VERSION__: JSON.stringify(libVersion) },
  plugins: [
    {
      enforce: 'pre',
      ...mdx({
        remarkPlugins: [remarkGfm],
        rehypePlugins: [
          rehypeSlug,
          [rehypeShiki, { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: 'light' }],
        ],
        providerImportSource: undefined,
      }),
    },
    react({ include: /\.(mdx|tsx?)$/ }),
    tailwindcss(),
  ],
  resolve: {
    alias: [
      { find: /^@normanaranez\/react-datagrid\/headless$/, replacement: lib('headless.ts') },
      { find: /^@normanaranez\/react-datagrid\/react-query$/, replacement: lib('reactQuery.ts') },
      { find: /^@normanaranez\/react-datagrid\/styles\.css$/, replacement: lib('styles.css') },
      { find: /^@normanaranez\/react-datagrid$/, replacement: lib('index.ts') },
    ],
  },
})
