'use client'
// The contact form. A hidden "website" field catches bots (people never see or fill it).
import { useActionState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { submitEnquiryAction, type EnquiryState } from '@/actions/enquiries'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'

export function EnquiryForm() {
  const [state, action, pending] = useActionState<EnquiryState, FormData>(submitEnquiryAction, {})
  if (state.sent) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-lg bg-emerald/10 p-4 text-emerald-deep">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> Thank you. We&apos;ll get back to you soon, usually the same day.
      </p>
    )
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <Input label="Your name" name="name" autoComplete="name" required maxLength={80} />
      <Input label="Phone or WhatsApp" name="phone" type="tel" autoComplete="tel" required maxLength={30} />
      <Input label="Email (optional)" name="email" type="email" autoComplete="email" maxLength={200} />
      <Textarea label="How can we help?" name="message" rows={5} required minLength={5} maxLength={2000} />
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Leave this empty</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {state.error && (
        <p className="text-sm font-medium text-maroon" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? 'Sending…' : 'Send message'}
      </Button>
    </form>
  )
}
