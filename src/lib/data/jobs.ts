// Every scheduled job, registered in one place. Import this before running a worker tick.
// Later tasks add theirs here (quote expiry, late-item alerts, …).
import { sendAppointmentReminders } from '@/lib/data/appointments'
import { registerJob } from '@/lib/data/worker'

registerJob('appointment-reminders', () => sendAppointmentReminders())
