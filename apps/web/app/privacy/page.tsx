import type { Metadata } from 'next'
import { PrivacyPage } from '@/modules/privacy-page/privacy-page'

export const metadata: Metadata = {
  title: 'Privacy Policy | Angkop',
  description: 'What Angkop and its browser extension collect, why, and how to have it deleted'
}

export default function Privacy() {
  return <PrivacyPage />
}
