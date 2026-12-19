'use client'
// Last resort when the root layout itself fails: plain page with its own html and body, since
// the site's layout, styles and fonts may be what broke.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en-IN">
      <body style={{ fontFamily: 'system-ui, sans-serif', background: '#fbf7ee', color: '#1d1d1b', display: 'grid', placeItems: 'center', minHeight: '100dvh', margin: 0, padding: 16, textAlign: 'center' }}>
        <title>Something went wrong · Sherwani Hub</title>
        <main>
          <h1 style={{ color: '#0b3d2e' }}>Something went wrong</h1>
          <p>Sorry, the site didn&apos;t load. Please try again in a moment.</p>
          <button type="button" onClick={() => retry()} style={{ marginTop: 16, padding: '10px 20px', background: '#0b3d2e', color: '#fbf7ee', border: 0, borderRadius: 8, fontSize: 16, cursor: 'pointer' }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  )
}
