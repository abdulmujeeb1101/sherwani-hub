import Link from 'next/link'
import { Buta } from '@/components/ui/motifs'
import { cn } from '@/lib/cn'

export function Logo({ name, className }: { name: string; className?: string }) {
  return (
    <Link href="/" className={cn('group flex items-center gap-2.5', className)} aria-label={`${name} home`}>
      <Buta className="h-8 w-8 text-gold-light transition-transform group-hover:rotate-6" />
      <span className="font-label-caps text-lg leading-none text-gold-light sm:text-xl">{name}</span>
    </Link>
  )
}
