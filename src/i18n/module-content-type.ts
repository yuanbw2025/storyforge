import { getProjectCopy } from './project-copy-browser'
import type { ModuleContentType } from '../components/layout/sidebar-tree'

/** Closed system metadata; custom class names and author text never enter this map. */
export function getModuleContentTypeDefinition(type: ModuleContentType) {
  const copy = getProjectCopy()
  return ({
    upstream: () => ({ label: copy.text("/source_d9b0425b985b71f443eaef59"), description: copy.text("/source_4fb3ebfc73d3c6ebb5fab3d6") }),
    writing: () => ({ label: copy.text("/source_685ad5410207eef1de3bd188"), description: copy.text("/source_138485e01e149d7807c0c878") }),
    downstream: () => ({ label: copy.text("/source_faa3e87e26be0348bfee8000"), description: copy.text("/source_85eb7dd233dfaab49297f106") }),
    tool: () => ({ label: copy.text("/source_c252814845e2f26ee4263e11"), description: copy.text("/source_c47489466e268f8d75d75327") }),
    experience: () => ({ label: copy.text("/source_9165e4c18502f950ded226cc"), description: copy.text("/source_cb1ce783b6af13b87be6af33") }),
    system: () => ({ label: copy.text("/source_424b80e4db01c117d0fae6ed"), description: copy.text("/source_380262d99739f79ca171bb58") }),
  })[type]()
}
