'use client'
// The heart: saves a style to the wishlist. Signed-out visitors are asked to sign in.
import { useState, useTransition } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Heart } from 'lucide-react'
import { toggleWishlistStyle } from '@/actions/account'
import { toast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'

export function WishlistButton({
  styleId,
  styleName,
  initialSaved,
  variant = 'icon',
  className,
}: {
  styleId: string
  styleName: string
  initialSaved: boolean
  variant?: 'icon' | 'button'
  className?: string
}) {
  const [saved, setSaved] = useState(initialSaved)
  const [pending, start] = useTransition()
  const router = useRouter()
  const pathname = usePathname()

  function toggle() {
    start(async () => {
      const result = await toggleWishlistStyle(styleId)
      if (!result.ok) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`)
        return
      }
      setSaved(result.saved)
      toast(result.saved ? `Saved ${styleName} to your wishlist` : `Removed ${styleName} from your wishlist`, 'info')
    })
  }

  const label = saved ? `Remove ${styleName} from your wishlist` : `Save ${styleName} to your wishlist`
  const icon = <Heart className={cn('h-5 w-5', saved ? 'fill-maroon text-maroon' : 'text-ink/70')} aria-hidden />
  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={saved}
        aria-label={label}
        title={label}
        className={cn('flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow-sm transition hover:bg-white', className)}
      >
        {icon}
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={saved}
      className={cn('flex items-center gap-1.5 text-sm font-semibold text-emerald hover:underline', className)}
    >
      {icon} {saved ? 'Saved to your wishlist' : 'Save to wishlist'}
    </button>
  )
}
