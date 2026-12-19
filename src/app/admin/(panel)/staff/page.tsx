// Staff accounts (owner only): add people, change roles, switch accounts off, reset passwords
// and 2-step codes. Everyone sets their own password and codes under My account.
import type { Metadata } from 'next'
import { createStaffAction, resetStaffPasswordAction, resetStaffTotpAction, setStaffActiveAction, setStaffRoleAction } from '@/actions/admin/staff'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { requireStaff } from '@/lib/auth/session'
import { db } from '@/lib/db'

export const metadata: Metadata = { title: 'Staff' }

const ROLES = [
  { value: 'OWNER', label: 'Owner (everything)' },
  { value: 'SALES', label: 'Sales (orders, customers, catalogue)' },
  { value: 'TAILOR', label: 'Tailor (production only, no contact details or money)' },
]

export default async function StaffPage() {
  const me = await requireStaff('OWNER')
  const staff = await db.staffUser.findMany({ orderBy: [{ active: 'desc' }, { role: 'asc' }, { name: 'asc' }] })
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl">Staff</h1>
      <ul className="flex flex-col gap-4">
        {staff.map((s) => (
          <li key={s.id}>
            <Card>
              <CardBody className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-lg font-semibold">{s.name}</span>
                  <span className="text-sm text-ink/70">{s.email}</span>
                  {s.id === me.id && <Badge>You</Badge>}
                  <Badge tone={s.active ? 'emerald' : 'neutral'}>{s.active ? 'Active' : 'Switched off'}</Badge>
                  <Badge tone={s.totpSecret ? 'emerald' : 'gold'}>{s.totpSecret ? '2-step on' : '2-step off'}</Badge>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <ActionForm action={setStaffRoleAction.bind(null, s.id)} className="flex-row items-end">
                    <Select label="Role" name={`role-${s.id}`} defaultValue={s.role} options={ROLES} />
                    <SubmitButton variant="outline">Change role</SubmitButton>
                  </ActionForm>
                  {s.id !== me.id && (
                    <ActionForm action={setStaffActiveAction.bind(null, s.id, !s.active)}>
                      <SubmitButton variant={s.active ? 'danger' : 'primary'}>{s.active ? 'Switch off' : 'Switch on'}</SubmitButton>
                    </ActionForm>
                  )}
                  <ActionForm action={resetStaffPasswordAction.bind(null, s.id)}>
                    <SubmitButton variant="outline" pendingLabel="Resetting…">
                      New one-time password
                    </SubmitButton>
                  </ActionForm>
                  {s.totpSecret && (
                    <ActionForm action={resetStaffTotpAction.bind(null, s.id)}>
                      <SubmitButton variant="outline" pendingLabel="Resetting…">
                        Switch off 2-step (lost phone)
                      </SubmitButton>
                    </ActionForm>
                  )}
                </div>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>
      <Card>
        <CardBody>
          <section aria-labelledby="add-staff" className="flex flex-col gap-4">
            <h2 id="add-staff" className="text-2xl">
              Add someone
            </h2>
            <ActionForm action={createStaffAction} className="max-w-xl">
              <Input label="Name" name="name" required maxLength={80} />
              <Input label="Email (to sign in)" name="email" type="email" required maxLength={200} />
              <Select label="Role" name="role" defaultValue="SALES" options={ROLES} />
              <SubmitButton>Add</SubmitButton>
            </ActionForm>
          </section>
        </CardBody>
      </Card>
    </div>
  )
}
