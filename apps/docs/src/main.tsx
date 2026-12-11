import { StrictMode, Suspense, lazy, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import '@normanaranez/react-gridwise/styles.css'
import './index.css'
import { DocLayout } from './components/DocLayout'
import { DocsSettingsProvider } from './components/DocsSettings'
import { mdxComponents } from './components/mdxComponents'
import { allPages } from './nav'

type MdxModule = { default: ComponentType<{ components?: typeof mdxComponents }> }
const pages = import.meta.glob<MdxModule>('./pages/**/*.mdx')

function pageFor(slug: string) {
  const file = `./pages/${slug || 'index'}.mdx`
  const load = pages[file]
  if (!load) return () => <p>Page not found.</p>
  const Page = lazy(load)
  return () => (
    <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
      <Page components={mdxComponents} />
    </Suspense>
  )
}

const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <DocLayout />,
      children: [
        ...allPages.map((p) => {
          const Page = pageFor(p.slug)
          return p.slug === '' ? { index: true, element: <Page /> } : { path: p.slug, element: <Page /> }
        }),
        { path: '*', element: <p>Page not found.</p> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
)

const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <DocsSettingsProvider>
        <RouterProvider router={router} />
      </DocsSettingsProvider>
    </QueryClientProvider>
  </StrictMode>,
)
