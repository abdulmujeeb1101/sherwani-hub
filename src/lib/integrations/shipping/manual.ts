// Shipping, manual mode: staff book the courier themselves and type in the tracking number. For
// well-known couriers the tracking link is filled in. (A Shiprocket booking integration can be added
// once the shop has an account; it isn't needed to run.)

const TRACKING_PAGES: Record<string, (n: string) => string> = {
  delhivery: (n) => `https://www.delhivery.com/track-v2/package/${encodeURIComponent(n)}`,
  bluedart: (n) => `https://www.bluedart.com/web/guest/trackdartresult?trackFor=0&trackNo=${encodeURIComponent(n)}`,
  dtdc: (n) => `https://www.dtdc.in/trace.asp?strCnno=${encodeURIComponent(n)}`,
  'india post': (n) => `https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx?cn=${encodeURIComponent(n)}`,
}

/** A tracking link for a known courier, or null. */
export function trackingLinkFor(courierName: string, trackingNumber: string): string | null {
  const page = TRACKING_PAGES[courierName.trim().toLowerCase()]
  return page && trackingNumber.trim() ? page(trackingNumber.trim()) : null
}

export const KNOWN_COURIERS = ['Delhivery', 'BlueDart', 'DTDC', 'India Post'] as const
