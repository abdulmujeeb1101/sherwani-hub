// The faceless dress form the outfit is drawn on.
const SKIN = '#e7ddcb'
const LINE = '#cdbf9f'

export function HeadAndNeck() {
  return (
    <g fill={SKIN} stroke={LINE} strokeWidth="1">
      <rect x="189" y="84" width="22" height="24" rx="4" />
      <ellipse cx="200" cy="62" rx="24" ry="30" />
    </g>
  )
}

export function Hands() {
  return (
    <g fill={SKIN} stroke={LINE} strokeWidth="1">
      <ellipse cx="116" cy="324" rx="9" ry="12" />
      <ellipse cx="284" cy="324" rx="9" ry="12" />
    </g>
  )
}

export function Feet() {
  return (
    <g fill={SKIN} stroke={LINE} strokeWidth="1">
      <ellipse cx="179" cy="562" rx="15" ry="6" />
      <ellipse cx="221" cy="562" rx="15" ry="6" />
    </g>
  )
}
