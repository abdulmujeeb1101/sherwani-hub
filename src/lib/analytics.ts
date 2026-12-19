// Which analytics to load: only services with an id set, and only after the visitor allowed
// analytics in the cookie banner (the `consent` cookie). Ids are checked so they can't break out
// of the inline script they're put in.
export type AnalyticsIds = { ga?: string; meta?: string; clarity?: string }

const VALID: Record<keyof AnalyticsIds, RegExp> = {
  ga: /^G-[A-Z0-9]{1,20}$/,
  meta: /^\d{1,20}$/,
  clarity: /^[a-zA-Z0-9]{1,20}$/,
}

export function analyticsToLoad(ids: AnalyticsIds, consent: string | undefined): AnalyticsIds {
  if (consent !== 'analytics') return {}
  const out: AnalyticsIds = {}
  for (const key of Object.keys(VALID) as (keyof AnalyticsIds)[]) {
    const id = ids[key]?.trim()
    if (id && VALID[key].test(id)) out[key] = id
  }
  return out
}

export function analyticsIdsFromEnv(env: NodeJS.ProcessEnv = process.env): AnalyticsIds {
  return { ga: env.NEXT_PUBLIC_GA_ID, meta: env.NEXT_PUBLIC_META_PIXEL_ID, clarity: env.NEXT_PUBLIC_CLARITY_ID }
}
