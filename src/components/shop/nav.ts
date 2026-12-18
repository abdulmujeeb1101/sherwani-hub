// Main navigation, shared by the header and the mobile menu. Round-2 pages are added later.
export const MAIN_NAV = [
  { href: '/collections', label: 'Collections' },
  { href: '/design', label: 'Design studio' },
  { href: '/fabrics', label: 'Fabrics' },
  { href: '/book', label: 'Book a visit' },
  { href: '/track', label: 'Track order' },
] as const

export const FOOTER_NAV = {
  Shop: [
    { href: '/collections', label: 'Collections' },
    { href: '/design', label: 'Design studio' },
    { href: '/fabrics', label: 'Fabrics' },
    { href: '/quote', label: 'Quote from a photo' },
  ],
  Help: [
    { href: '/book', label: 'Book a visit' },
    { href: '/track', label: 'Track your order' },
    { href: '/faq', label: 'FAQ' },
    { href: '/contact', label: 'Contact' },
    { href: '/about', label: 'About us' },
  ],
  Policies: [
    { href: '/policies/privacy', label: 'Privacy' },
    { href: '/policies/terms', label: 'Terms' },
    { href: '/policies/shipping', label: 'Shipping' },
    { href: '/policies/returns-alterations', label: 'Returns & alterations' },
    { href: '/policies/cancellation-refund', label: 'Cancellation & refund' },
    { href: '/policies/grievance-officer', label: 'Grievance officer' },
  ],
} as const

/** wa.me link with a friendly first message. `phone` is E.164 (+91…). */
export function whatsappLink(phone: string, text: string): string {
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
}
