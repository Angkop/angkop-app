import Link from 'next/link'
import { BrandMark } from '@/components/brand-mark'

// Public, and read mostly by people who are signed out (the Chrome Web Store reviewer, anyone
// deciding whether to sign up), so it has the logo only and not the app's navigation.
export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto w-full max-w-2xl px-4 pt-8">
        <Link href="/" className="inline-flex items-center gap-2" aria-label="Angkop, go to the home page">
          <BrandMark />
          <span className="font-display text-sm font-medium tracking-tight text-foreground">Angkop</span>
        </Link>
      </header>
      <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-10">{children}</main>
    </div>
  )
}
