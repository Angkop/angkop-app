import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { SITE_NAME } from '@/constants/site'

export const alt = 'Angkop: matches that actually fit, not just keywords that match'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const FONT_DIR = 'node_modules/@fontsource/inter/files'

// The image renderer has no access to Tailwind or the CSS variables, so this file needs inline
// styles and literal colors. They match app/icon.svg, whose tile blends into the background.
const COLORS = { background: '#009966', text: '#ffffff', highlight: '#ecfdf5', highlightText: '#004f3b' }

export default async function OpengraphImage() {
  const [icon, semibold, bold] = await Promise.all([
    readFile(join(process.cwd(), 'app/icon.svg'), 'base64'),
    readFile(join(process.cwd(), FONT_DIR, 'inter-latin-600-normal.woff')),
    readFile(join(process.cwd(), FONT_DIR, 'inter-latin-700-normal.woff'))
  ])

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          background: COLORS.background,
          color: COLORS.text,
          fontFamily: 'Inter'
        }}
      >
        <img
          src={`data:image/svg+xml;base64,${icon}`}
          alt=""
          width={500}
          height={500}
          style={{ position: 'absolute', right: 20, bottom: 0 }}
        />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '64px 72px'
          }}
        >
          <div style={{ display: 'flex', fontSize: 44, fontWeight: 700 }}>{SITE_NAME}</div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              fontSize: 72,
              fontWeight: 700,
              lineHeight: 1.2,
              letterSpacing: '-0.03em'
            }}
          >
            <div style={{ display: 'flex' }}>Matches that</div>
            <div style={{ display: 'flex' }}>
              <div
                style={{
                  display: 'flex',
                  background: COLORS.highlight,
                  color: COLORS.highlightText,
                  borderRadius: 14,
                  padding: '0 18px',
                  marginLeft: -4
                }}
              >
                actually fit
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', fontSize: 32, fontWeight: 600 }}>
            Job matching for Filipino job seekers
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Inter', data: semibold, weight: 600 },
        { name: 'Inter', data: bold, weight: 700 }
      ]
    }
  )
}
