// One settings section as a form, built from its current value (see src/lib/settings-form.ts).
import { saveSettingsAction } from '@/actions/admin/settings'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Card, CardBody } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { settingsFields, type FormField } from '@/lib/settings-form'
import type { SettingsKey } from '@/lib/settings-schema'

function Field({ field }: { field: FormField }) {
  switch (field.kind) {
    case 'group':
      return (
        <fieldset className="col-span-full grid gap-4 rounded-lg border border-ink/10 p-4 sm:grid-cols-2">
          <legend className="px-1 text-sm font-semibold">{field.label}</legend>
          {field.fields.map((f) => (
            <Field key={'name' in f ? f.name : f.label} field={f} />
          ))}
        </fieldset>
      )
    case 'day':
      return (
        <fieldset className="flex flex-wrap items-end gap-3">
          <legend className="mb-1 w-full text-sm font-semibold">{field.label}</legend>
          <Input label="Opens" name={`${field.name}.open`} type="time" defaultValue={field.open ?? '11:00'} className="w-32" />
          <Input label="Closes" name={`${field.name}.close`} type="time" defaultValue={field.close ?? '20:00'} className="w-32" />
          <label className="flex items-center gap-2 pb-3 text-sm">
            <input type="checkbox" name={`${field.name}.closed`} value="1" defaultChecked={field.open === null} className="h-5 w-5 accent-emerald" /> Closed
          </label>
        </fieldset>
      )
    case 'bool':
      return (
        <div className="flex items-center gap-3 self-end pb-3">
          <input type="hidden" name={field.name} value="0" />
          <input type="checkbox" id={field.name} name={field.name} value="1" defaultChecked={field.value} className="h-5 w-5 accent-emerald" />
          <label htmlFor={field.name} className="text-sm">
            {field.label}
          </label>
        </div>
      )
    case 'select':
      return <Select label={field.label} name={field.name} defaultValue={field.value} options={field.options.map((o) => ({ value: o, label: o.charAt(0) + o.slice(1).toLowerCase().replaceAll('_', ' ') }))} />
    case 'lines':
      return <Textarea label={field.label} name={field.name} defaultValue={field.value} rows={3} hint={field.hint} />
    case 'json':
      return <Textarea label={field.label} name={field.name} defaultValue={field.value} rows={6} hint={field.hint} className="col-span-full font-mono" />
    case 'number':
      return <Input label={field.label} name={field.name} type="number" step="any" defaultValue={field.value} hint={field.hint} required />
    case 'rupees':
      return <Input label={field.label} name={field.name} type="number" step="0.01" min={0} defaultValue={field.value} hint={field.hint} required />
    default:
      return <Input label={field.label} name={field.name} defaultValue={field.value} hint={field.hint} />
  }
}

export function SettingsSection({ id, title, note, settingsKey, value }: { id: string; title: string; note?: string; settingsKey: SettingsKey; value: unknown }) {
  return (
    <Card>
      <CardBody>
        <section aria-labelledby={id} className="flex flex-col gap-4">
          <h2 id={id} className="text-2xl">
            {title}
          </h2>
          {note && <p className="text-sm text-ink/75">{note}</p>}
          <ActionForm action={saveSettingsAction.bind(null, settingsKey)} className="gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {settingsFields(settingsKey, value).map((f) => (
                <Field key={'name' in f ? f.name : f.label} field={f} />
              ))}
            </div>
            <SubmitButton>Save {title.toLowerCase()}</SubmitButton>
          </ActionForm>
        </section>
      </CardBody>
    </Card>
  )
}
