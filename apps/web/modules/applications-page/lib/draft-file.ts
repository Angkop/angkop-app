// Characters Windows, macOS or Linux refuse in a file name, plus runs of whitespace.
function safeFileNamePart(value: string): string {
  return value
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
}

export function draftFileName(jobTitle: string, company: string): string {
  const parts = ['Cover Letter', safeFileNamePart(jobTitle), safeFileNamePart(company)].filter(Boolean)
  return `${parts.join(' - ')}.txt`
}

// Saves the text as a .txt file through the browser's normal download, with nothing sent anywhere.
export function downloadTextFile(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
