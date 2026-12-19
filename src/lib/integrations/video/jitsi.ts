// Video consultations use a free Jitsi Meet room (design §5.5): no account or app needed. The room
// name is random and long enough that nobody stumbles into it.
import { randomInt } from 'node:crypto'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'

export function videoRoomUrl(): string {
  const id = Array.from({ length: 12 }, () => ALPHABET[randomInt(0, ALPHABET.length)]).join('')
  return `https://meet.jit.si/SherwaniHub-${id}`
}
