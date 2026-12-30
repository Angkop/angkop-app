import type { Metadata } from 'next'
import { LoginPage } from '@/modules/login-page/login-page'

export const metadata: Metadata = {
  title: 'Angkop | Job matches that actually fit'
}

export default function Home() {
  return <LoginPage />
}
