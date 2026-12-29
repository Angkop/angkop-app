import { downloadBlob, safeFileNamePart } from '@/lib/download-file'

export function draftFileName(jobTitle: string, company: string): string {
  const parts = ['Cover Letter', safeFileNamePart(jobTitle), safeFileNamePart(company)].filter(Boolean)
  return `${parts.join(' - ')}.txt`
}

export function downloadTextFile(fileName: string, text: string): void {
  downloadBlob(fileName, new Blob([text], { type: 'text/plain;charset=utf-8' }))
}
