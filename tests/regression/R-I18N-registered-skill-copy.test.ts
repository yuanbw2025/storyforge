import { beforeAll, expect, it } from 'vitest'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { registeredSkillInstructionV1, registeredSkillLabelV1 } from '../../src/i18n/registered-skill-copy.generated'
import { AGENT_SKILLS, buildAgentSkillInputGuidanceV1, getAgentSkillLabelV1, getAgentSkillV1, resolveAgentSkillInputStateV1 } from '../../src/lib/agent/skill-registry'
import { createAgentSkillExecutionBindingV1 } from '../../src/lib/agent/execution-binding'

beforeAll(async () => { await prepareProjectCopyLocale('en') })

it('reads registered labels and complete input instructions in English without changing canonical Skill definitions or execution identities', () => {
  const original = JSON.stringify(AGENT_SKILLS)
  for (const skill of AGENT_SKILLS) {
    expect(getAgentSkillLabelV1(skill, 'en')).not.toMatch(/\p{Script=Han}/u)
    for (const policy of Object.values(skill.inputPolicy.states)) {
      expect(registeredSkillInstructionV1('en', policy.instruction)).not.toMatch(/\p{Script=Han}/u)
    }
  }
  const skill = getAgentSkillV1('outline.storyline-progress', 'outline')
  const binding = createAgentSkillExecutionBindingV1(skill)
  const state = resolveAgentSkillInputStateV1(skill, [])
  const guidance = buildAgentSkillInputGuidanceV1(skill, state, { locale: 'en' })
  expect(guidance).toContain(registeredSkillInstructionV1('en', skill.inputPolicy.states[state.state].instruction))
  expect(guidance).toContain(state.state)
  expect(guidance).toContain(state.handling)
  expect(guidance).not.toMatch(/\p{Script=Han}/u)
  expect(createAgentSkillExecutionBindingV1(skill)).toEqual(binding)
  expect(JSON.stringify(AGENT_SKILLS)).toBe(original)
  expect(buildAgentSkillInputGuidanceV1(skill, state)).toContain(skill.inputPolicy.states[state.state].instruction)
  expect(() => registeredSkillLabelV1('en', 'author supplied label')).toThrow('I18N_SKILL_COPY_CHANGED')
  expect(() => registeredSkillInstructionV1('en', 'user chosen instruction')).toThrow('I18N_SKILL_COPY_CHANGED')
})
