import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const paths=['src/components/worldview/WorldviewOriginPanel.tsx','src/components/worldview/WorldviewOriginSidebar.tsx',
  'src/components/worldview/WorldviewNaturalPanel.tsx','src/components/worldview/WorldviewHumanityPanel.tsx','src/components/codex/CodexSearchBar.tsx']
it.each(paths)('%s rejects fixed multilingual UI copy and stale Chinese default metadata in render expressions', path => {
  const source=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
  const failures:{line:number;text:string;kind:string}[]=[]
  const reject=(node:ts.Node,text:string,kind:string)=>failures.push({line:source.getLineAndCharacterOfPosition(node.getStart(source)).line+1,text,kind})
  function visit(node:ts.Node){
    if((ts.isStringLiteralLike(node)||ts.isTemplateHead(node)||ts.isTemplateMiddle(node)||ts.isTemplateTail(node))&&/\p{Script=Han}/u.test(node.text))reject(node,node.text,'runtime Han literal')
    if(ts.isJsxText(node)&&/\p{Letter}/u.test(node.text))reject(node,node.text,'fixed visible copy')
    if(ts.isJsxAttribute(node)&&['aria-label','aria-description','placeholder','title','alt'].includes(node.name.getText(source))
      &&node.initializer&&ts.isStringLiteral(node.initializer)&&/\p{Letter}/u.test(node.initializer.text))reject(node,node.initializer.text,'fixed accessibility copy')
    if(ts.isJsxExpression(node)&&/\b(?:FIELDS|WORLDVIEW_ORIGIN_FIELDS)\b/.test(node.getText(source)))reject(node,node.getText(source),'non-reactive Chinese metadata')
    ts.forEachChild(node,visit)
  }
  visit(source);expect(failures).toEqual([])
})
