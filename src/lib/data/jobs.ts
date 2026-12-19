// Every scheduled job, registered in one place. Import this before running a worker tick.
// Later tasks add theirs here (late-item alerts, …).
import { sendAppointmentReminders } from '@/lib/data/appointments'
import { expirePendingOrders } from '@/lib/data/checkout'
import { expireQuotes } from '@/lib/data/quotes'
import { registerJob } from '@/lib/data/worker'

registerJob('appointment-reminders', () => sendAppointmentReminders())
registerJob('quote-expiry', () => expireQuotes())
registerJob('unpaid-order-expiry', () => expirePendingOrders())
