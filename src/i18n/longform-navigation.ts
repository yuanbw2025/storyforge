import { getProjectCopy } from './project-copy-browser'
import { LONGFORM_SECTIONS, LONGFORM_STEPS, LONGFORM_VERSIONS, LONGFORM_SETTINGS, LONGFORM_MODES } from '../components/longform/navigation'

/** Project navigation labels only; canonical IDs, order and author values stay outside translation. */
export function getLongformNavigation() {
  const copy = getProjectCopy()
  const sections: Record<string, string> = {
    "library": copy.text("/source_2c365332399254610edfa825"),
    "workbench": copy.text("/source_0d4158e80870ccf6d0f90ef8"),
    "versions": copy.text("/source_2caa932a21ab2adc452c1818"),
    "derive": copy.text("/source_920719b1e92d403488eb68cb"),
    "import": copy.text("/source_7b6e9c534654f0e0728fc6d8"),
    "community": copy.text("/source_ee82eca57a98435ceef60e8d"),
    "settings": copy.text("/source_6f0841bfad97cb0b2b72b8ba"),
  }
  const steps: Record<string, string> = {
    "info": copy.text("/source_6fc083f1719ce288d8ef615e"),
    "inspiration": copy.text("/source_7e6c98ae066c149bd0b98846"),
    "world-rules": copy.text("/source_eb8014cbd66e92b7a4f85179"),
    "story-design": copy.text("/source_a4b297949d88da35cc5df7a5"),
    "characters": copy.text("/source_61329fdd2970af925f3712b9"),
    "relations": copy.text("/source_61bae4f3120e50f19dc91464"),
    "outline": copy.text("/source_4fc602a4c34143d29e0bc12a"),
    "detailed-outline": copy.text("/source_cd42ed464dbe026af546cfa4"),
    "chapters-list": copy.text("/source_7e2474c0a253d41e8bafb560"),
    "editor": copy.text("/source_7440f72812a56473ee9640c9"),
    "story-arc": copy.text("/source_e8968d4c3efe641c08dc456a"),
    "character-driven-plot": copy.text("/source_fcd2bd5d518e2bd3f2fb6c28"),
    "foreshadow": copy.text("/source_4b06aeb888e789dc2f254a3f"),
    "fact-library": copy.text("/source_34182e922deafdf0bb42aebf"),
    "state-table": copy.text("/source_a4a1ed7c317a1f6a113e2fb7"),
    "story-timeline": copy.text("/source_6d526948e4a7ceb1954906c0"),
    "locations": copy.text("/source_91aaf06885b8006009139da3"),
    "cultivation-progress": copy.text("/source_c579d383f7bac1aa4a9e23d5"),
    "scene-verify": copy.text("/source_8bc906f2a5e7781e01c7f531"),
    "style-learning": copy.text("/source_5dd0c648ca70da1313e5f46d"),
    "rag-library": copy.text("/source_21991ea9074c04fd16b71e59"),
    "prompts": copy.text("/source_0baf29ea55a64d86a0784f57"),
    "global-replace": copy.text("/source_0ba4b9d297b8239fa162a5b4"),
  }
  const modules: Record<string, string> = {
    "info": copy.text("/source_0b8d5fe02654193d867ff6cf"),
    "world-overview": copy.text("/source_b73d2fc065dce7eb715ecc13"),
    "inspiration": copy.text("/source_865917509150b1b12cbb8627"),
    "references": copy.text("/source_b9d8f8ba008ec0fd2e390617"),
    "world-rules": copy.text("/source_83208bafbbcb5adf8da9a614"),
    "worldview-origin": copy.text("/source_b04616e3a0a65c3d40427716"),
    "worldview-natural": copy.text("/source_e168e7898aa4e6cb73c295a4"),
    "worldview-humanity": copy.text("/source_7ce491e620d417e76f651a3c"),
    "history": copy.text("/source_12e715d180da5efbe0e5c75f"),
    "story-design": copy.text("/source_25262642e9c521c3a7d3ae9e"),
    "rules": copy.text("/source_801120d9e3234330b810455f"),
    "characters": copy.text("/source_0932e02c28cdf1e2d46b4d1f"),
    "characters-main": copy.text("/source_1a3612d5fefaff9783f3ae29"),
    "characters-minor": copy.text("/source_bb9f7713c1af14ee0e84eba6"),
    "characters-npc": "NPC",
    "characters-extra": copy.text("/source_111454b2f649ba3957d2285a"),
    "relations": copy.text("/source_0fab15eda769bf1852396036"),
    "outline": copy.text("/source_b18d3e788ec423238f64ba3d"),
    "detailed-outline": copy.text("/source_91fd6216ac904fb779664963"),
    "chapters-list": copy.text("/source_ecd5bc891da7a910247456f5"),
    "editor": copy.text("/source_866ad20e9dee78c53bab3b09"),
    "story-arc": copy.text("/source_a83db06edad4be8e52f70ea9"),
    "character-driven-plot": copy.text("/source_2f6c8ee744730b2d31c10fe7"),
    "foreshadow": copy.text("/source_0bb27f1383352865d209e29a"),
    "fact-library": copy.text("/source_8c95b60a21272ea7735a8348"),
    "state-table": copy.text("/source_71365c42b05b63e5ab86c4a8"),
    "inventory": copy.text("/source_f479357e2e04f546c2b97439"),
    "story-timeline": copy.text("/source_6d526948e4a7ceb1954906c0"),
    "locations": copy.text("/source_91aaf06885b8006009139da3"),
    "cultivation-progress": copy.text("/source_c579d383f7bac1aa4a9e23d5"),
    "scene-verify": copy.text("/source_8bc906f2a5e7781e01c7f531"),
    "style-learning": copy.text("/source_5dd0c648ca70da1313e5f46d"),
    "rag-library": copy.text("/source_21991ea9074c04fd16b71e59"),
    "prompts": copy.text("/source_f1d93955af498527aac0aaaa"),
    "global-replace": copy.text("/source_68b3f040ce6eded8228a4044"),
  }
  const versions: Record<string, string> = {
    'version-history': copy.text('/source_bb58d709f19dedbfee7df2da'),
    'export': copy.text('/source_e5627a760b0f1da180375ba2'),
  }
  const settings: Record<string, string> = {
    'settings': copy.text('/source_6f0841bfad97cb0b2b72b8ba'),
    'usage-stats': copy.text('/source_baa3fd6cfa2e66de2206a6d0'),
  }
  return {
    versions: LONGFORM_VERSIONS.map(([id]) => [id, versions[id]] as const),
    settings: LONGFORM_SETTINGS.map(([id]) => [id, settings[id]] as const),
    sections: LONGFORM_SECTIONS.map(([id]) => [id, sections[id]] as const),
    steps: LONGFORM_STEPS.map(step => ({ ...step, label: steps[step.modules[0][0]],
      modules: step.modules.map(([id]) => [id, modules[id]] as [typeof id, string]) })),
  }
}

export function getLongformModes() {
  const copy = getProjectCopy()
  const modes: Record<string, string> = {
    'steps': copy.text('/source_71279214a302006b6b43006e'),
    'nodes': copy.text('/source_e8f2182c37586a27802ea44b'),
    'agent': copy.text('/source_11b39c93777e8f1f3983bdba'),
  }
  return LONGFORM_MODES.map(id => [id, modes[id]] as const)
}
