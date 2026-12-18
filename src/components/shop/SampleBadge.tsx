import { Badge } from '@/components/ui/Badge'

/** Marks demo content from the seed. "Remove sample content" in the admin deletes it all. */
export function SampleBadge({ className }: { className?: string }) {
  return (
    <Badge tone="gold" className={className}>
      <span title="Demo content — replace before launch">Sample</span>
    </Badge>
  )
}
