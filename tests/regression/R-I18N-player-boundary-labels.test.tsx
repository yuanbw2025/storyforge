import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {afterAll,beforeAll,expect,it,vi} from 'vitest'
import TextOpenWorldPlayerErrorBoundary from '../../src/components/text-game/TextOpenWorldPlayerErrorBoundary'
import {changeLanguage} from '../../src/i18n'
import {projectCopyTranslator} from '../../src/i18n/project-copy'

vi.mock('../../src/lib/diagnostics/runtime-errors',()=>({recordRuntimeDiagnosticError:vi.fn()}))
beforeAll(()=>{window.history.replaceState(null,'','/?i18nPreview=1')})
afterAll(async()=>{await changeLanguage('zh-CN')})
it('a failed class boundary changes its two recovery labels without remounting or replaying recovery',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host)
 const onRecover=vi.fn(),onExit=vi.fn(),consoleError=vi.spyOn(console,'error').mockImplementation(()=>{})
 let attempts=0
 function Crash():never{attempts++;throw Error('Author / 作者 {private}')}
 const props={resetKey:1,onRecover,onExit}
 try{
  await act(async()=>{await changeLanguage('en');root.render(<TextOpenWorldPlayerErrorBoundary {...props}><Crash/></TextOpenWorldPlayerErrorBoundary>)})
  const attemptsAfterFailure=attempts
  const buttons=[...host.querySelectorAll('button')]
  expect(buttons.map(button=>button.textContent)).toEqual([
   projectCopyTranslator('en').text('/source_4a45b41924e2a903c783b7bd'),
   projectCopyTranslator('en').text('/source_596a53ed74d56c17902b752a'),
  ])
  expect(host.textContent).not.toContain('Author / 作者 {private}')
  await act(async()=>{buttons[0].click();buttons[1].click()})
  expect(onRecover).toHaveBeenCalledTimes(1);expect(onExit).toHaveBeenCalledTimes(1)
  await act(async()=>{await changeLanguage('de')})
  expect([...host.querySelectorAll('button')]).toEqual(buttons)
  expect(buttons.map(button=>button.textContent)).toEqual([
   projectCopyTranslator('de').text('/source_4a45b41924e2a903c783b7bd'),
   projectCopyTranslator('de').text('/source_596a53ed74d56c17902b752a'),
  ])
  expect(attempts).toBe(attemptsAfterFailure)
  expect(onRecover).toHaveBeenCalledTimes(1);expect(onExit).toHaveBeenCalledTimes(1)
  await act(async()=>root.render(<TextOpenWorldPlayerErrorBoundary {...props} resetKey={2}><input defaultValue="Author / 作者 {keep}"/></TextOpenWorldPlayerErrorBoundary>))
  expect(host.querySelector('input')?.value).toBe('Author / 作者 {keep}')
  expect(host.querySelector('[data-testid=text-open-world-runtime-render-blocking]')).toBeNull()
 }finally{await act(async()=>root.unmount());host.remove();consoleError.mockRestore()}
})
