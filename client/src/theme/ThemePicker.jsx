import { THEMES } from './themes'
import { ThemeScope } from './ThemeProvider'
import PlayerAvatar from './PlayerAvatar'

// "Visual style" setting: one card per theme, each drawn in its own theme.
export default function ThemePicker({ value, onChange, compact = false }) {
  return (
    <div className={`tpick ${compact ? 'tpick-compact' : ''}`} role="radiogroup" aria-label="Visual style">
      {THEMES.map((t) => (
        <button
          key={t.id}
          type="button"
          role="radio"
          aria-checked={value === t.id}
          className={`tpick-card ${value === t.id ? 'tpick-on' : ''}`}
          onClick={() => onChange(t.id)}
        >
          <ThemeScope theme={t.id} className="tpick-mini">
            <span className="tpick-row">
              <PlayerAvatar color="teal" seed="mini-a" size={20} expression="happy" />
              <i />
            </span>
            <span className="tpick-row">
              <PlayerAvatar color="coral" seed="mini-b" size={20} />
              <i />
            </span>
            <span className="tpick-btn" />
          </ThemeScope>
          <span className="tpick-name">
            {t.name}
            {value === t.id && <span aria-hidden="true"> ✓</span>}
          </span>
          <span className="tpick-blurb">{t.blurb}</span>
        </button>
      ))}
    </div>
  )
}
