import { useId, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ConfirmButton } from '../components/ConfirmButton'
import { ElapsedTime } from '../components/ElapsedTime'
import { NextExercise } from '../components/NextExercise'
import { Field } from '../components/Field'
import { NotFound } from '../components/NotFound'
import { formatResult, numberText, parseNumber, relativeDays } from '../lib/format'
import { lastResult } from '../lib/planner'
import { exerciseName, useExerciseMap, useStore } from '../lib/store'
import type { Workout, WorkoutEntry } from '../lib/types'

export function WorkoutScreen() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, updateEntry, addEntry, swapEntry, finishWorkout, deleteWorkout } = useStore()
  const workout = data.workouts.find((w) => w.id === id)

  if (!workout) return <NotFound what="Workout" />

  const done = workout.entries.filter((e) => e.status !== 'pending').length
  const total = workout.entries.length
  const isFinished = Boolean(workout.finishedAt)

  function onFinish() {
    finishWorkout(workout!.id)
    navigate(`/history/${workout!.id}`)
  }

  function onCancel() {
    deleteWorkout(workout!.id)
    navigate('/')
  }

  return (
    <div className="screen">
      <h1 style={{ marginBottom: 12 }}>Workout</h1>
      <div className="workout-bar">
        <div className="workout-bar-row">
          <ElapsedTime workout={workout} className={`timer ${isFinished ? 'muted' : ''}`} />
          <div className="workout-bar-count">
            <strong>
              {done}/{total}
            </strong>
            <span className="muted small"> exercises done</span>
          </div>
        </div>
        <div className="progress">
          <div style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </div>
      </div>

      {total === 0 && !isFinished && (
        <div className="empty">Your workout is empty.</div>
      )}

      <div className="list">
        {workout.entries.map((entry) => (
          <EntryCard
            key={entry.exerciseId}
            workout={workout}
            entry={entry}
            onChange={(patch) => updateEntry(workout.id, entry.exerciseId, patch)}
            onSwap={() => swapEntry(workout.id, entry.exerciseId)}
          />
        ))}
      </div>

      {!isFinished && (
        <>
          <NextExercise workout={workout} onAdd={(exerciseId) => addEntry(workout.id, exerciseId)} />
          <button
            className="btn-primary btn-block"
            style={{ marginTop: 20 }}
            onClick={onFinish}
            disabled={total === 0}
          >
            {done === total ? 'Finish workout' : `Finish (${total - done} unfinished)`}
          </button>
          <ConfirmButton className="btn-danger btn-block" confirmLabel="Tap again to cancel" onConfirm={onCancel}>
            Cancel workout
          </ConfirmButton>
          {done > 0 && (
            <p className="muted small" style={{ textAlign: 'center' }}>
              Cancelling throws the workout away. Finish instead to keep what you logged.
            </p>
          )}
        </>
      )}
    </div>
  )
}

/** Notes for one logged set. Collapsed to a button until there's something to say. */
function NoteField({ value, onChange }: { value: string; onChange: (note: string) => void }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  if (!open && !value) {
    return (
      <button className="btn-sm btn-ghost" style={{ marginBottom: 12 }} onClick={() => setOpen(true)}>
        + Note
      </button>
    )
  }
  return (
    <div className="field">
      <label htmlFor={id}>Note</label>
      <textarea
        id={id}
        className="note-input"
        rows={2}
        autoFocus={open && !value}
        value={value}
        placeholder="How did it feel? Form cues, settings…"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

function EntryCard({
  workout,
  entry,
  onChange,
  onSwap,
}: {
  workout: Workout
  entry: WorkoutEntry
  onChange: (patch: Partial<WorkoutEntry>) => void
  onSwap: () => void
}) {
  const { data } = useStore()
  const exercises = useExerciseMap()
  const exercise = exercises.get(entry.exerciseId)
  const previous = lastResult(entry.exerciseId, data.workouts.filter((w) => w.id !== workout.id))

  // The boxes keep their own text so they can be emptied and retyped. Last session's numbers
  // only prefill the starting value; they must not come back when a box is cleared.
  const [weightText, setWeightText] = useState(() => numberText(entry.weight ?? previous?.entry.weight))
  const [repsText, setRepsText] = useState(() => numberText(entry.reps ?? previous?.entry.reps))

  function markDone() {
    onChange({ status: 'done', weight: parseNumber(weightText), reps: parseNumber(repsText) })
  }

  return (
    <div className={`card entry ${entry.status}`}>
      <div className="row">
        <div className="row-main">
          <div className="entry-title">{exerciseName(exercises, entry.exerciseId)}</div>
          {exercise?.seatSetting && <div className="entry-seat">Seat: {exercise.seatSetting}</div>}
        </div>
        {entry.status === 'pending' && (
          <button className="btn-sm" onClick={onSwap} title="Swap for another exercise">
            Swap
          </button>
        )}
      </div>

      <div className="entry-last">
        {previous
          ? `Last: ${formatResult(previous.entry.weight, previous.entry.reps)} · ${relativeDays(previous.date)}`
          : 'First time'}
      </div>
      {previous?.entry.note && <div className="entry-note">“{previous.entry.note}”</div>}

      {entry.status === 'skipped' ? (
        <button className="btn-sm" onClick={() => onChange({ status: 'pending' })}>
          Undo skip
        </button>
      ) : (
        <>
          <div className="field-row">
            <Field
              label="Weight"
              type="number"
              inputMode="decimal"
              className="num-input"
              value={weightText}
              onChange={(e) => {
                setWeightText(e.target.value)
                onChange({ weight: parseNumber(e.target.value) })
              }}
            />
            <Field
              label="Reps"
              type="number"
              inputMode="numeric"
              className="num-input"
              value={repsText}
              onChange={(e) => {
                setRepsText(e.target.value)
                onChange({ reps: parseNumber(e.target.value) })
              }}
            />
          </div>
          <NoteField value={entry.note ?? ''} onChange={(note) => onChange({ note: note || undefined })} />
          {entry.status === 'pending' ? (
            <div className="btn-row" style={{ marginTop: 0 }}>
              <button className="btn-ghost" onClick={() => onChange({ status: 'skipped' })}>
                Skip
              </button>
              <button className="btn-primary" onClick={markDone}>
                Done
              </button>
            </div>
          ) : (
            <button className="btn-sm" onClick={() => onChange({ status: 'pending' })}>
              Mark not done
            </button>
          )}
        </>
      )}
    </div>
  )
}
