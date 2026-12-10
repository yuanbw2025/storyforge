/* global Blob, DOMException, Worker, URL, setTimeout, clearTimeout */
import fs from'node:fs'
import assert from'node:assert/strict'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium, webkit } from '@playwright/test'
// Manual, headless compatibility probe. No application bootstrap, database,
// model request, browser installation or visible window is involved.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const outputIndex = process.argv.indexOf('--out'), output = outputIndex < 0 ? undefined : process.argv[outputIndex + 1]
if (outputIndex >= 0 && (!output || !path.isAbsolute(output))) throw Error('I18N_DIAGNOSTIC_BROWSER_OUTPUT_INVALID')
const main=(await build({stdin:{resolveDir:root,contents:`export * from './src/i18n/project-copy-value';export * from './src/i18n/project-copy-transfer';export * from './src/i18n/project-copy-abort'`},bundle:true,write:false,platform:'browser',format:'iife',globalName:'DiagnosticUnderTest',target:'es2020',logLevel:'silent'})).outputFiles[0].text
const worker=(await build({stdin:{resolveDir:root,contents:`import{ textV1 }from'./src/lib/narrative-domain/json';import{ projectCopyDiagnosticTransferV1 }from'./src/i18n/project-copy-transfer';self.onmessage=()=>{try{textV1(1,'Author 原文 {keep} 😀')}catch(error){self.postMessage({raw:error.message,diagnostic:projectCopyDiagnosticTransferV1(error)})}}`},bundle:true,write:false,platform:'browser',format:'iife',target:'es2020',logLevel:'silent'})).outputFiles[0].text
const reports=[]
for(const[name,engine]of Object.entries({chromium,webkit})){
 if(!fs.existsSync(engine.executablePath())){reports.push({engine:name,status:'not-installed'});continue}
 const browser=await engine.launch({headless:true});try{const context=await browser.newContext(),page=await context.newPage();const requests=[];page.on('request',r=>requests.push(r.url()));await page.setContent('<!doctype html><html lang="en"><body></body></html>');await page.addScriptTag({content:main});const result=await page.evaluate(async workerSource=>{const m=globalThis.DiagnosticUnderTest;m.installProjectCopyReader(()=>({text:(_key,p)=>p?.p0?'Invalid field '+p.p0:'Canceled'}));const copy=new m.ProjectCopyText('/source_000000000000000000000000','原始取消');const error=new m.ProjectCopyAbortError(copy),original=new DOMException('原始取消','AbortError');const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'})),worker=new Worker(url);let response;try{response=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('WORKER_TIMEOUT')),5000);worker.onmessage=e=>{clearTimeout(timer);resolve(e.data)};worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message))};worker.postMessage('start')})}finally{worker.terminate();URL.revokeObjectURL(url)}const restored=new m.ProjectCopyDiagnosticError(m.readProjectCopyDiagnosticTransferV1(response.diagnostic,response.raw)),native=restored.formatNative('en');return{abortInstance:error instanceof DOMException,abortName:error.name,code:error.code,legacyCode:original.code,sameString:String(error)===String(original),sameJSON:JSON.stringify(error)===JSON.stringify(original),abortNative:error.formatNative('en'),workerRoundtrip:restored.message===response.raw,authorUnchanged:native.includes('Author 原文 {keep} 😀'),nativeFixedWords:native.includes('Invalid field')&&!native.includes('必须是'),rawMessagePreserved:restored.message.includes('必须是 string')}},worker);for(const key of ['abortInstance','sameString','sameJSON','workerRoundtrip','authorUnchanged','nativeFixedWords','rawMessagePreserved'])assert.equal(result[key],true,name+':'+key);assert.equal(result.code,result.legacyCode);assert.equal(result.abortName,'AbortError');assert.equal(result.abortNative,'Canceled');assert.equal(requests.filter(url=>/^https?:/.test(url)).length,0);reports.push({engine:name,status:'passed',...result,networkRequests:requests.filter(url=>/^https?:/.test(url)).length,localBlobRequests:requests.filter(url=>url.startsWith('blob:')).length,headless:true,scope:'Pure source diagnostic codec and DOMException compatibility in actual engines;not a full compiler/app/platform acceptance'})}finally{await browser.close()}}
const report = JSON.stringify({ reports }, null, 2) + '\n'
if (output) fs.writeFileSync(output, report)
else process.stdout.write(report)
if (reports.some(report => report.status !== 'passed')) process.exitCode = 1
