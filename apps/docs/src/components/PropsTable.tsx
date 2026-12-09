import api from '../generated/api.json';

type Api = Record<string, { description: string; members: { name: string; type: string; optional: boolean; description: string; defaultValue?: string }[] }>;
const data = api as Api;

/**
 * Props/fields table generated from the library's TypeScript types
 * (`pnpm --filter docs api` regenerates it).
 */
export function PropsTable({ of, only, exclude }: { of: string; only?: string[]; exclude?: string[] }) {
  const entry = data[of];
  if (!entry) return <p className="text-rose-600">Unknown type “{of}”.</p>;
  let members = entry.members;
  if (only) members = only.map((n) => members.find((m) => m.name === n)).filter((m): m is NonNullable<typeof m> => !!m);
  if (exclude) members = members.filter((m) => !exclude.includes(m.name));
  return (
    <div className="not-prose my-4 overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
      <table className="w-full text-sm">
        <caption className="sr-only">{of}</caption>
        <thead className="bg-zinc-50 text-start dark:bg-zinc-900">
          <tr>
            <th scope="col" className="px-3 py-2 text-start font-semibold">Name</th>
            <th scope="col" className="px-3 py-2 text-start font-semibold">Type</th>
            <th scope="col" className="px-3 py-2 text-start font-semibold">Description</th>
          </tr>
        </thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.name} className="border-t border-zinc-200 align-top dark:border-zinc-800">
              <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">
                {m.name}
                {m.optional ? '' : <span className="text-rose-600" title="required"> *</span>}
              </td>
              <td className="max-w-xs px-3 py-2 font-mono text-xs break-words text-zinc-600 dark:text-zinc-400">{m.type}</td>
              <td className="px-3 py-2">
                {m.description || <span className="text-zinc-400">—</span>}
                {m.defaultValue ? <div className="mt-1 text-xs text-zinc-500">Default: <code>{m.defaultValue}</code></div> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
