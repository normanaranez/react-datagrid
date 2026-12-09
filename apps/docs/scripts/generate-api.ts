/**
 * Extracts the public interfaces (members, types, optionality and JSDoc) from
 * the library's source so the docs' props tables can't drift from the code.
 * Uses the TypeScript 5 compiler API (TypeScript 7 has no JS API).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript5';

const here = dirname(fileURLToPath(import.meta.url));
const libSrc = resolve(here, '../../../packages/datagrid/src');
const files = [
  'types.ts',
  'theme/tokens.ts',
  'core/useDataGrid.ts',
  'features/i18n/locales/en.ts',
  'features/filter/filterFns.ts',
].map((f) => resolve(libSrc, f));

const program = ts.createProgram(files, {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  jsx: ts.JsxEmit.ReactJSX,
  strict: true,
  skipLibCheck: true,
});
const checker = program.getTypeChecker();

interface Member {
  name: string;
  type: string;
  optional: boolean;
  description: string;
  defaultValue?: string;
}
const out: Record<string, { description: string; members: Member[] }> = {};

const print = (node: ts.Node, sf: ts.SourceFile) => node.getText(sf).replace(/\s+/g, ' ');

for (const file of files) {
  const sf = program.getSourceFile(file);
  if (!sf) continue;
  ts.forEachChild(sf, (node) => {
    if (!ts.isInterfaceDeclaration(node) || !node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return;
    const symbol = checker.getSymbolAtLocation(node.name);
    const description = symbol ? ts.displayPartsToString(symbol.getDocumentationComment(checker)) : '';
    const members: Member[] = [];
    for (const m of node.members) {
      if (!ts.isPropertySignature(m) && !ts.isMethodSignature(m)) continue;
      const name = m.name.getText(sf).replace(/^'|'$/g, '');
      const msym = checker.getSymbolAtLocation(m.name);
      const doc = msym ? ts.displayPartsToString(msym.getDocumentationComment(checker)) : '';
      const defaultTag = msym?.getJsDocTags(checker).find((t) => t.name === 'default');
      const type = ts.isPropertySignature(m)
        ? m.type
          ? print(m.type, sf)
          : 'unknown'
        : `(${m.parameters.map((p) => print(p, sf)).join(', ')}) => ${m.type ? print(m.type, sf) : 'void'}`;
      members.push({
        name,
        type,
        optional: !!m.questionToken,
        description: doc,
        ...(defaultTag?.text ? { defaultValue: ts.displayPartsToString(defaultTag.text) } : {}),
      });
    }
    out[node.name.text] = { description, members };
  });
}

const target = resolve(here, '../src/generated/api.json');
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, `${JSON.stringify(out, null, 2)}\n`);
console.log(`Wrote ${Object.keys(out).length} interfaces to src/generated/api.json`);
