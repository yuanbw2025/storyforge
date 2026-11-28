import { test, expect } from '@playwright/test'

test('061 refine-current-event UI restores exact selected fields and updates the original row without changing identity or other content',async({page,context,baseURL})=>{
  const origin=new URL(baseURL!).origin
  let calls=0
  await context.addInitScript(()=>localStorage.setItem('storyforge_guide_completed','history061-event-refine'))
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    if(req.method()==='POST'&&url.pathname.endsWith('/synthetic-event-refine/v1/chat/completions')){
      calls++;const sent=JSON.parse(req.postData()!).messages.map((row:{content:string})=>row.content).join('\n');expect(sent).toContain('固定目标');expect(sent).toContain('原过程完整保留作为输入')
      const captured=/主机(?:分配的)?草稿身份：(\[[^\n]*\])/.exec(sent);expect(captured).not.toBeNull();const ids=JSON.parse(captured![1]) as string[]
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({choices:[{message:{content:JSON.stringify({version:1,events:[{draftId:ids[0],description:'待确认的完善过程'}]})}}],usage:{prompt_tokens:1000,completion_tokens:200,total_tokens:1200}})})
    }
    return url.origin===origin&&['GET','HEAD'].includes(req.method())?route.continue():route.abort()
  })
  await page.goto('./')
  const f=await page.evaluate(async endpoint=>{
    const load=new Function('path','return import(path)') as <T>(path:string)=>Promise<T>
    const {seedCurrentWorkspace}=await load<typeof import('../helpers/current-workspace')>('/storyforge/tests/helpers/current-workspace.ts'),{useHistoricalStore}=await load<typeof import('../../src/stores/historical')>('/storyforge/src/stores/historical.ts'),{useAIConfigStore}=await load<typeof import('../../src/stores/ai-config')>('/storyforge/src/stores/ai-config.ts'),{db}=await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    const f=await seedCurrentWorkspace('061 完善原事件页面'),id=await useHistoricalStore.getState().addEvent({projectId:f.scope.projectId,title:'保留的原事件',era:'custom',year:19,date:'炭火十九年',description:'原过程完整保留作为输入',impact:'作者原后果',isHistorical:true},f.scope)
    useAIConfigStore.getState().setConfig({provider:'openai',apiKey:'synthetic-local-only',model:'gpt-4.1-mini',baseUrl:endpoint,maxTokens:0,temperature:0.35});return {scope:f.scope,id,before:(await db.historicalTimelineEvents.get(id))!}
  },`${origin}/synthetic-event-refine/v1`)
  const read=()=>page.evaluate(async projectId=>{const {db}=await(new Function('return import("/storyforge/src/lib/db/schema.ts")'))();return db.historicalTimelineEvents.where('projectId').equals(projectId).toArray()},f.scope.projectId)
  await page.goto(`./workspace/${f.scope.projectId}?module=history`)
  await page.getByRole('button',{name:'历史时间轴',exact:true}).click();await page.getByRole('button',{name:/保留的原事件/}).click();await page.getByRole('button',{name:'AI 完善事件：保留的原事件',exact:true}).click()
  let dialog=page.getByRole('dialog',{name:'历史事件候选',exact:true})
  await expect(dialog.getByRole('combobox',{name:'完善原事件',exact:true})).toHaveValue(String(f.id));await dialog.getByRole('checkbox',{name:'完善字段：影响与后果',exact:true}).uncheck();await dialog.getByRole('button',{name:'生成事件候选',exact:true}).click()
  await expect(dialog.getByRole('textbox',{name:'第1个事件的过程',exact:true})).toHaveValue('待确认的完善过程');await expect(dialog.getByRole('textbox',{name:'第1个事件的名称',exact:true})).toBeDisabled();await expect(dialog.getByRole('textbox',{name:'第1个事件的影响',exact:true})).toHaveValue('作者原后果');await expect(dialog.getByRole('textbox',{name:'第1个事件的影响',exact:true})).toBeDisabled()
  await dialog.getByRole('textbox',{name:'第1个事件的过程',exact:true}).fill('作者改过的完善过程\n尾空格  ');await dialog.getByRole('checkbox',{name:'采用完善：保留的原事件',exact:true}).check()
  await dialog.getByRole('button',{name:'关闭事件候选',exact:true}).click();await expect(dialog).not.toBeVisible();await page.reload();await page.getByRole('button',{name:'历史时间轴',exact:true}).click();await page.getByRole('button',{name:'继续编辑：完善已有历史事件',exact:true}).click();dialog=page.getByRole('dialog',{name:'历史事件候选',exact:true})
  await expect(dialog.getByRole('textbox',{name:'第1个事件的过程',exact:true})).toHaveValue('作者改过的完善过程\n尾空格  ');await expect(dialog.getByRole('checkbox',{name:'采用完善：保留的原事件',exact:true})).toBeChecked();expect(await read()).toEqual([f.before]);expect(calls).toBe(1)
  await dialog.getByRole('button',{name:'采用所选完善候选',exact:true}).click();await expect(dialog).not.toBeVisible()
  await page.reload();const rows=await read();expect(rows).toHaveLength(1);expect({...rows[0],updatedAt:f.before.updatedAt}).toEqual({...f.before,description:'作者改过的完善过程\n尾空格  '});expect(calls).toBe(1)
})
