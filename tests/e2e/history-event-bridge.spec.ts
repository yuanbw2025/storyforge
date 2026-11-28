import { test, expect } from '@playwright/test'

test('061 bridge UI binds two original events, restores a selected candidate and appends without changing either anchor',async({page,context,baseURL})=>{
  const origin=new URL(baseURL!).origin
  let calls=0
  await context.addInitScript(()=>localStorage.setItem('storyforge_guide_completed','history061-event-bridge'))
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    if(req.method()==='POST'&&url.pathname.endsWith('/synthetic-event-bridge/v1/chat/completions')){
      calls++;const sent=JSON.parse(req.postData()!).messages.map((row:{content:string})=>row.content).join('\n')
      expect(sent).toContain('固定锚点');expect(sent).toContain('起点完整事实');expect(sent).toContain('终点完整事实')
      const captured=/主机(?:分配的)?草稿身份：(\[[^\n]*\])/.exec(sent);expect(captured).not.toBeNull();const ids=JSON.parse(captured![1]) as string[]
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({choices:[{message:{content:JSON.stringify({version:1,events:ids.map((draftId,index)=>({draftId,title:`待确认衔接${index+1}`,era:'custom',date:'灰潮之前三旬',description:'待确认设想：连接两端因果的新事件',impact:'待确认后果'}))})}}],usage:{prompt_tokens:1200,completion_tokens:300,total_tokens:1500}})})
    }
    return url.origin===origin&&['GET','HEAD'].includes(req.method())?route.continue():route.abort()
  })
  await page.goto('./')
  const f=await page.evaluate(async endpoint=>{
    const load=new Function('path','return import(path)') as <T>(path:string)=>Promise<T>
    const {seedCurrentWorkspace}=await load<typeof import('../helpers/current-workspace')>('/storyforge/tests/helpers/current-workspace.ts'),{useHistoricalStore}=await load<typeof import('../../src/stores/historical')>('/storyforge/src/stores/historical.ts'),{useAIConfigStore}=await load<typeof import('../../src/stores/ai-config')>('/storyforge/src/stores/ai-config.ts'),{db}=await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    const f=await seedCurrentWorkspace('061 两事件衔接页面'),a=await useHistoricalStore.getState().addEvent({projectId:f.scope.projectId,title:'起点事件',era:'custom',year:null,date:'灰潮前',description:'起点完整事实',isHistorical:false},f.scope),b=await useHistoricalStore.getState().addEvent({projectId:f.scope.projectId,title:'终点事件',era:'custom',year:null,date:'灰潮后',description:'终点完整事实',isHistorical:false},f.scope)
    useAIConfigStore.getState().setConfig({provider:'openai',apiKey:'synthetic-local-only',model:'gpt-4.1-mini',baseUrl:endpoint,maxTokens:0,temperature:0.35});return {scope:f.scope,a,b,before:await db.historicalTimelineEvents.where('projectId').equals(f.scope.projectId).toArray()}
  },`${origin}/synthetic-event-bridge/v1`)
  await page.goto(`./workspace/${f.scope.projectId}?module=history`)
  await page.getByRole('button',{name:'历史时间轴',exact:true}).click();await page.getByRole('button',{name:'AI 生成事件',exact:true}).click()
  let dialog=page.getByRole('dialog',{name:'历史事件候选',exact:true})
  await dialog.getByRole('combobox',{name:'事件生成方式',exact:true}).selectOption('bridge');await dialog.getByRole('spinbutton',{name:'本批最多事件数',exact:true}).fill('1')
  await expect(dialog.getByRole('button',{name:'生成事件候选',exact:true})).toBeDisabled();await dialog.getByRole('combobox',{name:'衔接起点事件',exact:true}).selectOption(String(f.a));await dialog.getByRole('combobox',{name:'衔接终点事件',exact:true}).selectOption(String(f.a));await expect(dialog.getByRole('button',{name:'生成事件候选',exact:true})).toBeDisabled()
  await dialog.getByRole('combobox',{name:'衔接终点事件',exact:true}).selectOption(String(f.b));await dialog.getByRole('button',{name:'生成事件候选',exact:true}).click()
  const choice=dialog.getByRole('checkbox').first();await expect(choice).not.toBeChecked();await choice.check()
  await dialog.getByRole('button',{name:'关闭事件候选',exact:true}).click();await expect(dialog).not.toBeVisible();await page.reload();await page.getByRole('button',{name:'历史时间轴',exact:true}).click();await page.getByRole('button',{name:'继续编辑：历史事件候选',exact:true}).click()
  dialog=page.getByRole('dialog',{name:'历史事件候选',exact:true});await expect(dialog.getByRole('checkbox').first()).toBeChecked();expect(calls).toBe(1)
  await dialog.getByRole('button',{name:'加入所选事件（1）',exact:true}).click()
  await expect(dialog).not.toBeVisible()
  const after=await page.evaluate(async projectId=>{const {db}=await(new Function('return import("/storyforge/src/lib/db/schema.ts")'))();return db.historicalTimelineEvents.where('projectId').equals(projectId).toArray()},f.scope.projectId)
  expect(after).toHaveLength(3);for(const before of f.before)expect(after.find((row:{id:number})=>row.id===before.id)).toEqual(before);expect(calls).toBe(1)
})
