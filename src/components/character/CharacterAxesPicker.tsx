import { useTranslation } from '../../i18n'
import { characterUiTranslator, characterRoleLabel, characterMoralLabel, characterOrderLabel, characterAlignmentLabel } from '../../i18n/character-ui'
import type {
  CharacterMoralAxis,
  CharacterOrderAxis,
  CharacterRoleWeight,
} from '../../lib/types'
import {
  MORAL_AXES,
  ORDER_AXES,
  ROLE_WEIGHTS,
} from '../../lib/character/character-axes'

interface Props {
  roleWeight: CharacterRoleWeight | null
  moralAxis: CharacterMoralAxis | null
  orderAxis: CharacterOrderAxis | null
  onChange: (value: {
    roleWeight: CharacterRoleWeight | null
    moralAxis: CharacterMoralAxis | null
    orderAxis: CharacterOrderAxis | null
  }) => void
  compact?: boolean
}

export default function CharacterAxesPicker({
  roleWeight, moralAxis, orderAxis, onChange, compact = false,
}: Props) {
  const { lang } = useTranslation(), t = characterUiTranslator(lang)
  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      <div>
        <p className="text-[11px] text-text-muted mb-1">{t('weightRequired')}</p>
        <div className="grid grid-cols-4 gap-1">
          {ROLE_WEIGHTS.map(weight => (
            <button
              key={weight}
              type="button"
              onClick={() => onChange({ roleWeight: weight, moralAxis, orderAxis })}
              className={`px-2 py-1.5 text-xs rounded border transition-colors ${
                roleWeight === weight
                  ? 'bg-accent text-white border-accent'
                  : 'bg-bg-base text-text-secondary border-border hover:border-accent/50'
              }`}
            >
              {characterRoleLabel(lang, weight)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-[11px] text-text-muted mb-1">{t('alignmentRequired')}</p>
        <div className="grid grid-cols-[44px_repeat(3,minmax(0,1fr))] gap-1 items-stretch">
          <span />
          {MORAL_AXES.map(moral => (
            <span key={moral} className="text-[10px] text-center text-text-muted py-0.5">
              {characterMoralLabel(lang, moral)}
            </span>
          ))}
          {ORDER_AXES.map(order => (
            <div key={order} className="contents">
              <span className="text-[10px] text-text-muted flex items-center">
                {characterOrderLabel(lang, order)}
              </span>
              {MORAL_AXES.map(moral => {
                const selected = moralAxis === moral && orderAxis === order
                return (
                  <button
                    key={`${order}-${moral}`}
                    type="button"
                    onClick={() => onChange({ roleWeight, moralAxis: moral, orderAxis: order })}
                    className={`px-1 py-1.5 text-[10px] rounded border transition-colors ${
                      selected
                        ? 'bg-accent/15 text-accent border-accent'
                        : 'bg-bg-base text-text-secondary border-border hover:border-accent/50'
                    }`}
                  >
                    {characterAlignmentLabel(lang, order, moral, true)}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
