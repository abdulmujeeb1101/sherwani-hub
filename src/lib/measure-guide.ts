// Names and how-to steps for each measurement (design §5.3), shared by the form and the guide.
import type { MeasurementField } from '@/lib/domain/measurements'

export const MEASUREMENT_GROUPS: { title: string; fields: MeasurementField[] }[] = [
  { title: 'Upper body', fields: ['neck', 'chest', 'stomach', 'seat', 'shoulder', 'sleeve', 'armhole', 'bicep', 'wrist', 'garment_length'] },
  { title: 'Lower body', fields: ['waist', 'thigh', 'knee', 'calf', 'bottom', 'outseam', 'inseam', 'rise'] },
  { title: 'Other', fields: ['height', 'weight_kg', 'head', 'foot_size'] },
]

export const MEASUREMENT_LABELS: Record<MeasurementField, string> = {
  neck: 'Neck',
  chest: 'Chest',
  stomach: 'Stomach',
  seat: 'Seat (hips)',
  shoulder: 'Shoulder width',
  sleeve: 'Sleeve length',
  armhole: 'Armhole',
  bicep: 'Bicep',
  wrist: 'Wrist',
  garment_length: 'Outfit length',
  waist: 'Waist',
  thigh: 'Thigh',
  knee: 'Knee',
  calf: 'Calf',
  bottom: 'Bottom opening',
  outseam: 'Outseam (side length)',
  inseam: 'Inseam',
  rise: 'Rise',
  height: 'Height',
  weight_kg: 'Weight',
  head: 'Head (for the safa)',
  foot_size: 'Shoe size',
}

export const MEASURE_STEPS: Record<MeasurementField, string> = {
  neck: 'Around the base of the neck, where a collar sits. Keep one finger inside the tape.',
  chest: 'Around the fullest part of the chest, under the arms, with the tape level across the back. Breathe normally.',
  stomach: 'Around the widest part of the stomach, usually at the navel.',
  seat: 'Around the fullest part of the seat, with feet together.',
  shoulder: 'Across the back, from the tip of one shoulder to the other.',
  sleeve: 'From the shoulder tip down to the wrist bone, with the arm relaxed.',
  armhole: 'Around the shoulder joint, through the armpit.',
  bicep: 'Around the fullest part of the upper arm.',
  wrist: 'Around the wrist bone.',
  garment_length: 'From the base of the neck at the back down to where you want the outfit to end.',
  waist: 'Around the waist, where you wear your trousers.',
  thigh: 'Around the fullest part of the thigh.',
  knee: 'Around the knee, with the leg slightly bent.',
  calf: 'Around the fullest part of the calf.',
  bottom: 'Around the ankle opening you want for the trouser or churidar.',
  outseam: 'From the waist down the side of the leg to the ankle.',
  inseam: 'From the crotch down the inside of the leg to the ankle.',
  rise: 'From the crotch seam up to the waist, at the front.',
  height: 'Standing straight against a wall, without shoes.',
  weight_kg: 'Your weight in kg.',
  head: 'Around the head, just above the ears and across the forehead.',
  foot_size: 'Your usual UK shoe size, for the mojari.',
}

/** A short video per field, when the shop adds one (a slot for now). */
export const MEASURE_VIDEOS: Partial<Record<MeasurementField, string>> = {}

/** The unit shown after a value. */
export function unitLabel(field: MeasurementField, unit: 'in' | 'cm'): string {
  if (field === 'weight_kg') return 'kg'
  if (field === 'foot_size') return 'UK'
  return unit
}
