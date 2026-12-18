import { whatsappLink } from '@/components/shop/nav'

/** The floating "chat on WhatsApp" button, on every shop page. */
export function WhatsAppButton({ phone, shopName }: { phone: string; shopName: string }) {
  return (
    <a
      href={whatsappLink(phone, `Hello ${shopName}, I'd like to know more about a made-to-measure outfit.`)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp (opens WhatsApp)"
      className="fixed bottom-5 right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full border-2 border-gold-light bg-emerald text-ivory shadow-royal transition-transform hover:scale-105"
    >
      <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden>
        <path
          d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M8.6 8.2c.2-.5.5-.5.8-.5h.5c.2 0 .4 0 .6.5l.7 1.6c.1.3 0 .5-.1.7l-.5.6c-.1.2-.2.3 0 .6.5.9 1.4 1.8 2.4 2.3.3.2.4.1.6-.1l.6-.7c.2-.2.4-.2.6-.1l1.6.8c.3.1.4.3.4.5 0 .5-.2 1.2-.8 1.5-.6.3-1.4.5-3-.2-2-.9-3.6-2.8-4.1-3.9-.6-1.1-.6-2.2-.3-2.6z"
          fill="currentColor"
        />
      </svg>
    </a>
  )
}
