import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'
import {createBuiltinAssemblyScope} from './project-builtin-assembled-origins.mjs'

const file='src/lib/ai/prompt-seeds-core.ts'
/** @param {string} source @param {string} text */
function literal(source,text,index=0){
 const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true)
 /** @type {{start: number; end: number}[]} */
 const found=[]
 /** @param {ts.Node} node */
 function visit(node){if(ts.isStringLiteralLike(node)&&node.text===text)found.push({start:node.getStart(tree),end:node.end});ts.forEachChild(node,visit)}visit(tree)
 assert.ok(found[index]);return found[index]
}
const source=`import {withPreparationContentMethods} from './prompt-seeds-content-methods';
const SHARED='项目指令';
const CORE_PROMPT_BASE_SEEDS=[{assetId:'SF.TEST',moduleKey:'story.generate',systemPrompt:SHARED,description:'旧说明'}];
export const CORE_PROMPT_SEEDS=CORE_PROMPT_BASE_SEEDS.map(withPreparationContentMethods);
const unrelated='项目指令';`

test('only the closed registered seed position or private constant owns an origin',()=>{
 const scope=createBuiltinAssemblyScope(file,source,['CORE_PROMPT_BASE_SEEDS'])
 assert.equal(scope(literal(source,'项目指令'))?.kind,'closed-constant')
 assert.deepEqual(scope(literal(source,'旧说明')),{assetId:'SF.TEST',moduleKey:'story.generate',property:'description',direct:true,kind:'seed-field'})
 assert.equal(scope(literal(source,'项目指令',1)),undefined)
})
test('extra constant readers and public aliases remain outside native coverage',()=>{
 for(const extra of ['console.log(SHARED)','export {SHARED}','export const ALIAS=SHARED']){
  const text=source+'\n'+extra
  assert.equal(createBuiltinAssemblyScope(file,text,['CORE_PROMPT_BASE_SEEDS'])(literal(text,'项目指令')),undefined)
 }
})
test('raw root reads cannot be hidden behind an otherwise valid compiled export',()=>{
 for(const extra of ['console.log(CORE_PROMPT_BASE_SEEDS)','export const LEAK=CORE_PROMPT_BASE_SEEDS','CORE_PROMPT_BASE_SEEDS.push({})']){
  const text=source+'\n'+extra,scope=createBuiltinAssemblyScope(file,text,['CORE_PROMPT_BASE_SEEDS'])
  assert.equal(scope(literal(text,'项目指令')),undefined);assert.equal(scope(literal(text,'旧说明')),undefined)
 }
})
const prep=`import {INSPIRATION_PREPARATION_LABELS} from '../inspiration/preparation-contract';
function preparationSystemPrompt(mode:'organize'){
 const method={organize:'方法说明'}[mode];
 return \`动作：\${INSPIRATION_PREPARATION_LABELS[mode]}；方法：\${method}\`;
}
export const INSPIRATION_PREPARATION_PROMPT_SEEDS=[{assetId:'SF.PREP',moduleKey:'inspiration.prepare.organize',systemPrompt:preparationSystemPrompt('organize')}];`
const prepFile='src/lib/ai/prompt-seeds-preparation.ts',prepRoots=['INSPIRATION_PREPARATION_PROMPT_SEEDS']
test('the existing bounded preparation factory has only literal seed callers',()=>{
 assert.equal(createBuiltinAssemblyScope(prepFile,prep,prepRoots)(literal(prep,'方法说明'))?.kind,'closed-preparation-factory')
 for(const text of [prep+'\nconsole.log(preparationSystemPrompt("organize"))',prep.replace('function preparationSystemPrompt','export function preparationSystemPrompt'),prep.replace('return `','console.log(method); return `')])
  assert.equal(createBuiltinAssemblyScope(prepFile,text,prepRoots)(literal(text,'方法说明')),undefined)
})
test('genre captions are finite metadata, with no additional raw in-module reader',()=>{
 const text=`const HISTORICAL=[];export const GENRE_PACK_SEEDS=[...HISTORICAL];export const GENRE_PACKS=[{id:'general',label:'分类说明',description:'介绍'}];`,path='src/lib/ai/prompt-seeds-genre-packs.ts'
 assert.deepEqual(createBuiltinAssemblyScope(path,text,['HISTORICAL'])(literal(text,'分类说明')),{kind:'genre-caption',id:'general',property:'label'})
 assert.equal(createBuiltinAssemblyScope(path,text+'\nconsole.log(GENRE_PACKS)',['HISTORICAL'])(literal(text,'分类说明')),undefined)
})
