import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  OWN_LIMITS,
  checkOwnCategory,
  splitPasted,
  useOwnCategories,
  saveOwnCategory,
  deleteOwnCategory,
} from './ownCategories'

// "Make your own" — hand-typed categories, NO AI. Shared by the Imposter,
// Who Am I? and Fake Artist setup screens (standalone and in Tournament
// Mode's per-game settings). Lists are saved in this browser; selecting one
// sends it to the server (`onUseOwnCategory`) so the game can draw from it.
//
// useOwnCategoryPicker() returns three pieces a setup screen places itself:
//   pills  — the host's saved categories, tagged "Yours", for the pill group
//   button — the "Make your own" button, for beside the AI option
//   sheet  — the editor (portal; render it anywhere)
// plus `error` for a failed selection.

const START_ROWS = 5

export function useOwnCategoryPicker({
  gameId,
  playerCount = 0,
  roomOwnNames = [], // names already registered in this room (survive a refresh)
  onUseOwnCategory, // (gameId, name, entries, cb) => void
  onRemoveOwnCategory, // (name) => void — forget it in this room
  isActive, // (name) => boolean
  onSelect, // (name) => void, after the server accepted it
  onDeselect, // (name) => void, host tapped an active pill (optional)
  onRemoved, // (name) => void, deleted / renamed while selected
  disabled = false,
}) {
  const saved = useOwnCategories()
  const [editing, setEditing] = useState(null) // null | 'new' | record
  const [pendingId, setPendingId] = useState(null)
  const [error, setError] = useState('')
  const minEntries = gameId === 'who-am-i' ? playerCount : 0

  function register(record, after) {
    if (!onUseOwnCategory) return
    const need = Math.max(OWN_LIMITS.entriesMin, minEntries)
    if (record.entries.length < need) {
      setError(
        `“${record.name}” has ${record.entries.length} entries — Who Am I? needs one per player (${need}). Edit it to add more.`,
      )
      return
    }
    setPendingId(record.id)
    setError('')
    onUseOwnCategory(gameId, record.name, record.entries, (res) => {
      setPendingId(null)
      if (res?.error) {
        setError(res.error)
        return
      }
      after?.()
      onSelect(res.name)
    })
  }

  function tap(record) {
    if (disabled || pendingId) return
    if (isActive(record.name)) {
      onDeselect?.(record.name)
      return
    }
    register(record)
  }

  const savedNames = new Set(saved.map((c) => c.name.toLowerCase()))
  // Registered in the room but not in this browser (storage cleared, or
  // another device): still selectable, just not editable here.
  const roomOnly = roomOwnNames.filter((n) => !savedNames.has(n.toLowerCase()))

  const pills = (
    <>
      {saved.map((c) => (
        <span key={c.id} className="own-pill-wrap">
          <button
            type="button"
            className={`pill own-pill ${!disabled && isActive(c.name) ? 'pill-active' : ''}`}
            onClick={() => tap(c)}
            disabled={disabled}
            aria-busy={pendingId === c.id}
          >
            {c.name} <span className="pill-custom-badge pill-yours-badge">Yours</span>
          </button>
          <button
            type="button"
            className="own-pill-edit"
            onClick={() => setEditing(c)}
            aria-label={`Edit ${c.name}`}
            title="Edit"
          >
            ✎
          </button>
        </span>
      ))}
      {roomOnly.map((name) => (
        <button
          key={`room:${name}`}
          type="button"
          className={`pill own-pill ${!disabled && isActive(name) ? 'pill-active' : ''}`}
          onClick={() => !disabled && (isActive(name) ? onDeselect?.(name) : onSelect(name))}
          disabled={disabled}
        >
          {name} <span className="pill-custom-badge pill-yours-badge">Yours</span>
        </button>
      ))}
    </>
  )

  const button = (
    <button type="button" className="pill pill-own-feature" onClick={() => setEditing('new')}>
      ✍️ Make your own
    </button>
  )

  const sheet = editing && (
    <OwnCategorySheet
      record={editing === 'new' ? null : editing}
      minEntries={minEntries}
      otherNames={saved.filter((c) => c.id !== editing?.id).map((c) => c.name)}
      onClose={() => setEditing(null)}
      onSave={(data) => {
        const prev = editing === 'new' ? null : editing
        const record = saveOwnCategory({ id: prev?.id, ...data })
        setEditing(null)
        // A new list is selected straight away; an edited one that was in
        // use is re-sent so the room plays the new version.
        const renamed = prev && prev.name.toLowerCase() !== record.name.toLowerCase()
        if (!prev) register(record)
        else if (isActive(prev.name)) {
          register(record, () => {
            if (renamed) onRemoved?.(prev.name)
          })
        }
        if (renamed) onRemoveOwnCategory?.(prev.name)
      }}
      onDelete={
        editing === 'new'
          ? null
          : () => {
              deleteOwnCategory(editing.id)
              onRemoveOwnCategory?.(editing.name)
              if (isActive(editing.name)) onRemoved?.(editing.name)
              setEditing(null)
            }
      }
    />
  )

  return { pills, button, sheet, error, hasAny: saved.length + roomOnly.length > 0 }
}

// The "Or make your own" block: the manual button beside the AI option.
// Works with AI off — then it's the only button.
export function CustomCategorySlot({ ownButton, aiOption }) {
  return (
    <div className="ai-custom-slot">
      <span className="ai-custom-label">Or make your own</span>
      <div className="custom-slot-actions">
        {ownButton}
        {aiOption}
      </div>
    </div>
  )
}

// ---- the editor sheet --------------------------------------------------

function OwnCategorySheet({ record, minEntries, otherNames, onClose, onSave, onDelete }) {
  const [name, setName] = useState(record?.name ?? '')
  const [rows, setRows] = useState(() => {
    const base = record?.entries ?? []
    return base.length >= START_ROWS ? [...base] : [...base, ...Array(START_ROWS - base.length).fill('')]
  })
  const [note, setNote] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const rowRefs = useRef([])
  const focusRow = useRef(null)
  const sheetRef = useRef(null)
  const nameRef = useRef(null)
  const vv = useVisualViewport()

  const check = checkOwnCategory({ name, rows }, { minEntries, otherNames })
  const canSave = check.problems.length === 0

  const closeRef = useRef(onClose)
  useLayoutEffect(() => {
    closeRef.current = onClose
  })
  useEffect(() => {
    nameRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [])

  useLayoutEffect(() => {
    if (focusRow.current == null) return
    const el = rowRefs.current[focusRow.current]
    focusRow.current = null
    if (el) {
      el.focus()
      el.scrollIntoView({ block: 'nearest' })
    }
  })

  function setRow(i, value) {
    setRows((prev) => prev.map((r, j) => (j === i ? value : r)))
  }

  function addRowAfter(i) {
    if (rows.length >= OWN_LIMITS.entriesMax) {
      setNote(`That's the limit — ${OWN_LIMITS.entriesMax} entries.`)
      return
    }
    setRows((prev) => [...prev.slice(0, i + 1), '', ...prev.slice(i + 1)])
    focusRow.current = i + 1
  }

  function onRowKey(e, i) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (i === rows.length - 1) addRowAfter(i)
    else {
      focusRow.current = i + 1
      setRows((prev) => [...prev]) // re-render to run the focus effect
    }
  }

  function onRowPaste(e, i) {
    const text = e.clipboardData?.getData('text') ?? ''
    if (!/[\n,]/.test(text)) return // a single value pastes normally
    e.preventDefault()
    const parts = splitPasted(text).filter(Boolean)
    if (!parts.length) return
    setRows((prev) => {
      const before = prev.slice(0, i)
      const current = prev[i]?.trim() ? [prev[i]] : []
      const after = prev.slice(i + 1).filter((r) => r.trim()) // blank rows below get filled by the paste
      let next = [...before, ...current, ...parts, ...after]
      const filled = next.filter((r) => r.trim()).length
      if (filled > OWN_LIMITS.entriesMax) {
        next = next.filter((r) => r.trim()).slice(0, OWN_LIMITS.entriesMax)
        setNote(`Kept the first ${OWN_LIMITS.entriesMax} — that's the limit.`)
      } else {
        setNote(`Added ${parts.length} from the paste.`)
      }
      if (next.length < START_ROWS) next = [...next, ...Array(START_ROWS - next.length).fill('')]
      focusRow.current = Math.min(before.length + current.length + parts.length, next.length - 1)
      return next
    })
  }

  function removeRow(i) {
    setRows((prev) => (prev.length <= 1 ? [''] : prev.filter((_, j) => j !== i)))
    setNote('')
  }

  const countLine = `${check.count} ${check.count === 1 ? 'entry' : 'entries'}, ${check.need} needed`

  // Follow the visible viewport so the Save bar stays above the phone
  // keyboard (iOS doesn't shrink the layout viewport for it).
  const style = vv ? { height: `${vv.height}px`, top: `${vv.offsetTop}px` } : undefined

  return createPortal(
    <div className="own-sheet-backdrop" style={style} onClick={onClose}>
      <div
        ref={sheetRef}
        className="own-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="own-sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="own-sheet-head">
          <h2 id="own-sheet-title" className="own-sheet-title">
            {record ? 'Edit your category' : 'Make your own'}
          </h2>
          <button type="button" className="own-sheet-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="own-sheet-body">
          <label className="label" htmlFor="own-name">
            Category name
          </label>
          <input
            id="own-name"
            ref={nameRef}
            className="input own-input"
            type="text"
            value={name}
            maxLength={OWN_LIMITS.nameMax}
            placeholder="Friends"
            autoComplete="off"
            enterKeyHint="next"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                focusRow.current = 0
                setRows((prev) => [...prev])
              }
            }}
          />

          <div className="own-entries-head">
            <span className="label">Entries</span>
            <span
              className={`own-count ${check.count >= check.need ? 'own-count-ok' : ''}`}
              aria-live="polite"
            >
              {countLine}
            </span>
          </div>
          <p className="hint own-hint">
            Enter goes to the next row. Paste a list with line breaks or commas to fill many at once.
          </p>

          <ol className="own-rows">
            {rows.map((value, i) => {
              const dup = check.duplicateRows.has(i)
              const long = check.longRows.has(i)
              return (
                <li key={i} className={`own-row ${dup || long ? 'own-row-bad' : ''}`}>
                  <input
                    ref={(el) => (rowRefs.current[i] = el)}
                    className="input own-input"
                    type="text"
                    value={value}
                    maxLength={OWN_LIMITS.entryMax}
                    placeholder={`Name ${i + 1}`}
                    autoComplete="off"
                    enterKeyHint="next"
                    aria-label={`Entry ${i + 1}`}
                    aria-invalid={dup || long}
                    onChange={(e) => setRow(i, e.target.value)}
                    onKeyDown={(e) => onRowKey(e, i)}
                    onPaste={(e) => onRowPaste(e, i)}
                  />
                  <button
                    type="button"
                    className="own-row-delete"
                    onClick={() => removeRow(i)}
                    aria-label={`Delete entry ${i + 1}`}
                  >
                    ✕
                  </button>
                  {(dup || long) && (
                    <span className="own-row-flag">{dup ? 'Duplicate' : `Over ${OWN_LIMITS.entryMax} characters`}</span>
                  )}
                </li>
              )
            })}
          </ol>
          <button
            type="button"
            className="btn btn-text own-add-row"
            onClick={() => addRowAfter(rows.length - 1)}
            disabled={rows.length >= OWN_LIMITS.entriesMax}
          >
            + Add a row
          </button>
          {note && <p className="hint">{note}</p>}

          {onDelete && (
            <button
              type="button"
              className={`btn btn-text own-delete ${confirmDelete ? 'own-delete-confirm' : ''}`}
              onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
            >
              {confirmDelete ? 'Tap again to delete it for good' : 'Delete this category'}
            </button>
          )}
        </div>

        <div className="own-sheet-foot">
          {!canSave && <p className="own-why">{check.problems[0]}</p>}
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canSave}
            onClick={() => onSave({ name: check.name, entries: check.entries })}
          >
            {record ? 'Save changes' : 'Save and use'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function useVisualViewport() {
  const [box, setBox] = useState(() => readViewport())
  useEffect(() => {
    const v = window.visualViewport
    if (!v) return
    const update = () => setBox(readViewport())
    v.addEventListener('resize', update)
    v.addEventListener('scroll', update)
    return () => {
      v.removeEventListener('resize', update)
      v.removeEventListener('scroll', update)
    }
  }, [])
  return box
}

function readViewport() {
  const v = typeof window !== 'undefined' ? window.visualViewport : null
  return v ? { height: v.height, offsetTop: v.offsetTop } : null
}
