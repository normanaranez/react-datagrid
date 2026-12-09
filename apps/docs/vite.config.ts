import { fileURLToPath } from 'node:url'
import mdx from '@mdx-js/rollup'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const lib = (p: string) => fileURLToPath(new URL(`../../packages/datagrid/src/${p}`, import.meta.url))

// The docs consume the library's source directly so edits hot-reload.
export default defineConfig({
  plugins: [{ enforce: 'pre', ...mdx() }, react({ include: /\.(mdx|tsx?)$/ }), tailwindcss()],
  resolve: {
    alias: [
      { find: /^@yourscope\/datagrid\/headless$/, replacement: lib('headless.ts') },
      { find: /^@yourscope\/datagrid\/styles\.css$/, replacement: lib('styles.css') },
      { find: /^@yourscope\/datagrid$/, replacement: lib('index.ts') },
    ],
  },
})
