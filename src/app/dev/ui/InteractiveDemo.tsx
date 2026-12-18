'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FileInput } from '@/components/ui/FileInput'
import { RadioCards } from '@/components/ui/RadioCards'
import { Tabs } from '@/components/ui/Tabs'
import { toast } from '@/components/ui/Toast'

export function InteractiveDemo() {
  const [open, setOpen] = useState(false)
  const [collar, setCollar] = useState('BAND')
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => setOpen(true)}>Open dialog</Button>
        <Button variant="outline" onClick={() => toast('Design saved')}>
          Success toast
        </Button>
        <Button variant="outline" onClick={() => toast('Payment failed. Please try again.', 'error')}>
          Error toast
        </Button>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Book a trial">
        <p className="text-sm text-ink/80">Dialogs trap focus and close with Esc.</p>
        <div className="mt-4 flex justify-end">
          <Button onClick={() => setOpen(false)}>Done</Button>
        </div>
      </Dialog>
      <RadioCards
        legend="Collar (controlled)"
        name="collar-demo"
        value={collar}
        onChange={setCollar}
        options={[
          { value: 'BAND', label: 'Band collar' },
          { value: 'HIGH_BAND', label: 'High band', hint: '+₹500' },
          { value: 'SHAWL', label: 'Shawl lapel', hint: '+₹800' },
        ]}
      />
      <FileInput name="photos" label="Reference photos" multiple hint="Up to 5 JPG, PNG or WebP, 10 MB each" />
      <Tabs
        label="Order details"
        tabs={[
          { id: 'design', label: 'Design', content: <p className="text-sm">Fabric, collar, length…</p> },
          { id: 'measure', label: 'Measurements', content: <p className="text-sm">Chest 42 in…</p> },
          { id: 'pay', label: 'Payments', content: <p className="text-sm">Advance paid ₹14,288</p> },
        ]}
      />
    </div>
  )
}
