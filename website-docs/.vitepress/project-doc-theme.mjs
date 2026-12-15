/** VitePress 1.x does not expose these three accessible labels as options.
 * Transform only their exact upstream component/slot, before Vue compilation;
 * a changed upstream slot fails explicitly instead of leaving English behind. */
/** @returns {import('vite').Plugin} */
export function projectDocThemeLabels() {
  return {
    name: 'storyforge-doc-native-theme-labels', enforce: 'pre',
    transform(code, id) {
      if (id.includes('?')) return
      const target = id.replaceAll('\\', '/').match(/\/vitepress\/dist\/client\/theme-default\/components\/(VPNavBarMenu|VPNavBarHamburger|VPNavBarExtra)\.vue$/)?.[1]
      if (!target) return
      let result = code
      if (target === 'VPNavBarMenu') result = code.replace(/(?<=id="main-nav-aria-label" class="visually-hidden">\s*)Main Navigation(?=\s*<\/span>)/, '{{ theme.projectDocsNative.navigation }}')
      if (target === 'VPNavBarExtra') result = code.replace(/(?<=class="VPNavBarExtra"\s*)label="extra navigation"/, ':label="theme.projectDocsNative.more"')
      if (target === 'VPNavBarHamburger') {
        result = code.replace(/aria-label="mobile navigation"/, ':aria-label="theme.projectDocsNative.navigation"')
          .replace('<script lang="ts" setup>', '<script lang="ts" setup>\nimport { useData } from "../composables/data"\nconst { theme } = useData()')
      }
      if (result === code || result.includes('aria-label="mobile navigation"') || result.includes('label="extra navigation"')) throw Error('DOC_THEME_LABEL_SLOT_CHANGED:' + target)
      return result
    },
  }
}
