// Edit a style and its photos. The garment can't change (it decides the options): make a new style.
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { removeStyleImageAction } from '@/actions/admin/catalog'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { StyleForm } from '@/components/admin/StyleForm'
import { StyleImageUpload } from '@/components/admin/StyleImageUpload'
import { requireStaff } from '@/lib/auth/session'
import { db } from '@/lib/db'
import { fileUrl } from '@/lib/files'

export const metadata: Metadata = { title: 'Edit style' }

export default async function EditStylePage({ params }: PageProps<'/admin/styles/[id]'>) {
  await requireStaff('OWNER', 'SALES')
  const { id } = await params
  const style = await db.style.findUnique({ where: { id }, include: { images: { orderBy: { sort: 'asc' }, include: { file: true } } } })
  if (!style) notFound()
  const [groups, fabrics] = await Promise.all([
    db.optionGroup.findMany({ include: { values: { orderBy: { sort: 'asc' } } }, orderBy: [{ step: 'asc' }, { sort: 'asc' }] }),
    db.fabric.findMany({ where: { garmentTypes: { has: style.garmentType } }, orderBy: { name: 'asc' } }),
  ])
  return (
    <div className="flex flex-col gap-8">
      <Link href="/admin/styles" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All styles
      </Link>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-4xl">{style.name}</h1>
        {style.active && (
          <Link href={`/styles/${style.slug}`} className="text-sm font-semibold text-emerald underline">
            View on the site
          </Link>
        )}
      </div>
      <StyleForm style={style} garmentType={style.garmentType} groups={groups} fabrics={fabrics} />

      <section aria-labelledby="photos" className="flex flex-col gap-4">
        <h2 id="photos" className="text-2xl">
          Photos
        </h2>
        {style.images.length === 0 && <p className="text-sm text-ink/70">No photos yet: the site shows a drawing of the design instead.</p>}
        <ul className="flex flex-wrap gap-4">
          {style.images.map((img) => (
            <li key={img.id} className="flex w-40 flex-col gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
              <img src={fileUrl(img.file)} alt={img.alt} className="h-40 w-40 rounded-lg object-cover ring-1 ring-ink/10" />
              <ActionForm action={removeStyleImageAction.bind(null, img.id)}>
                <SubmitButton variant="outline" pendingLabel="Removing…">
                  Remove
                </SubmitButton>
              </ActionForm>
            </li>
          ))}
        </ul>
        <StyleImageUpload styleId={style.id} styleName={style.name} />
      </section>
    </div>
  )
}
