import { GUIDE_OPTIONS, type GuideKey, type GuideState } from './guideSettings'

/*
 * Composition guides. Pure on-screen overlays: they ignore the pointer, are hidden from
 * screen readers, and are never part of the image data, so they can never end up in an export.
 */

export function GuidesOverlay({ guides }: { guides: GuideState }) {
  if (!guides.thirds && !guides.horizontal && !guides.vertical && !guides.crosshair) return null
  return (
    <div className="guides" aria-hidden="true">
      {guides.thirds && (
        <>
          <span className="guide guide--v" style={{ left: '33.333%' }} />
          <span className="guide guide--v" style={{ left: '66.667%' }} />
          <span className="guide guide--h" style={{ top: '33.333%' }} />
          <span className="guide guide--h" style={{ top: '66.667%' }} />
        </>
      )}
      {guides.vertical && <span className="guide guide--v guide--centre" style={{ left: '50%' }} />}
      {guides.horizontal && <span className="guide guide--h guide--centre" style={{ top: '50%' }} />}
      {guides.crosshair && <span className="guide-crosshair" />}
    </div>
  )
}

/** Small drawings of each guide, for the toggle buttons. */
function GuideGlyph({ kind }: { kind: GuideKey }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="1.5" y="1.5" width="15" height="15" rx="2" opacity="0.55" />
      {kind === 'thirds' && <path d="M6.5 1.5v15M11.5 1.5v15M1.5 6.5h15M1.5 11.5h15" />}
      {kind === 'horizontal' && <path d="M1.5 9h15" />}
      {kind === 'vertical' && <path d="M9 1.5v15" />}
      {kind === 'crosshair' && <path d="M9 5.5v7M5.5 9h7" />}
    </svg>
  )
}

type GuideTogglesProps = {
  guides: GuideState
  onToggle: (key: GuideKey) => void
}

export function GuideToggles({ guides, onToggle }: GuideTogglesProps) {
  return (
    <div className="guide-toggles" role="group" aria-label="參考線">
      {GUIDE_OPTIONS.map((g) => (
        <button
          key={g.key}
          type="button"
          className="guide-toggle"
          aria-pressed={guides[g.key]}
          onClick={() => onToggle(g.key)}
        >
          <GuideGlyph kind={g.key} />
          <span>{g.label}</span>
        </button>
      ))}
    </div>
  )
}
