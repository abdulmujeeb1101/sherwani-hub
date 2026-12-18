// How to measure: a figure with the main tape lines, and steps (plus a video slot) per field.
import { PlayCircle } from 'lucide-react'
import { MEASURE_STEPS, MEASURE_VIDEOS, MEASUREMENT_GROUPS, MEASUREMENT_LABELS } from '@/lib/measure-guide'

const LINES = [
  { n: 1, label: 'Chest', y: 112, x1: 76, x2: 164 },
  { n: 2, label: 'Stomach', y: 146, x1: 80, x2: 160 },
  { n: 3, label: 'Waist', y: 170, x1: 82, x2: 158 },
  { n: 4, label: 'Seat', y: 196, x1: 78, x2: 162 },
]

function Figure() {
  return (
    <svg viewBox="0 0 240 400" role="img" aria-label="Where to place the tape" className="h-80 w-auto">
      <g fill="#efe6d2" stroke="#b8913a" strokeWidth="1.5">
        <circle cx="120" cy="42" r="24" />
        <path d="M108 64h24v14h-24z" />
        <path d="M78 82c10-6 22-8 42-8s32 2 42 8l10 30v90l-10 10H78l-10-10v-90z" />
        <path d="M70 90l-22 110 12 4 26-96zM170 90l22 110-12 4-26-96z" />
        <path d="M80 212h38l-4 168H92zM122 212h38l-12 168h-22z" />
      </g>
      <g stroke="#0f6b4f" strokeWidth="2" strokeDasharray="5 4">
        {LINES.map((l) => (
          <line key={l.n} x1={l.x1} x2={l.x2} y1={l.y} y2={l.y} />
        ))}
        <line x1="78" x2="162" y1="84" y2="84" />
        <line x1="172" x2="194" y1="92" y2="204" />
        <line x1="70" x2="70" y1="70" y2="212" />
      </g>
      <g fontSize="11" fill="#1e1b16" fontFamily="sans-serif">
        {LINES.map((l) => (
          <text key={l.n} x={l.x2 + 6} y={l.y + 4}>
            {l.label}
          </text>
        ))}
        <text x="168" y="80">Shoulder</text>
        <text x="196" y="160">Sleeve</text>
        <text x="8" y="140">Length</text>
      </g>
    </svg>
  )
}

export function MeasureGuide() {
  return (
    <div className="grid gap-6 md:grid-cols-[auto_minmax(0,1fr)]">
      <div className="flex justify-center rounded-xl bg-cream/60 p-4">
        <Figure />
      </div>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink/80">
          Use a soft tape, over a thin shirt. Keep the tape snug but not tight. Ask someone to help with the back and
          the sleeve.
        </p>
        {MEASUREMENT_GROUPS.map((group) => (
          <div key={group.title}>
            <h4 className="font-label-caps text-xs text-emerald">{group.title}</h4>
            <dl className="mt-2 flex flex-col gap-2 text-sm">
              {group.fields.map((field) => (
                <div key={field}>
                  <dt className="font-semibold">{MEASUREMENT_LABELS[field]}</dt>
                  <dd className="text-ink/75">
                    {MEASURE_STEPS[field]}
                    {MEASURE_VIDEOS[field] && (
                      <a href={MEASURE_VIDEOS[field]} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-1 font-semibold text-emerald hover:underline">
                        <PlayCircle className="h-4 w-4" aria-hidden /> Watch how
                      </a>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  )
}
