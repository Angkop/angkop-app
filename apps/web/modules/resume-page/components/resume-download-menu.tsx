import { useState } from 'react'
import { ChevronDown, Download, FileText, FileType } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { downloadBlob, safeFileNamePart } from '@/lib/download-file'
import type { ResumeContent, ResumeFormat } from '../types'

export function ResumeDownloadMenu({
  content,
  format,
  pdf,
  isDisabled
}: {
  content: ResumeContent
  format: ResumeFormat
  // The file shown in the preview, or null while it is being redrawn or could not be made.
  pdf: Blob | null
  isDisabled: boolean
}) {
  const [isPreparing, setIsPreparing] = useState(false)
  const fileName = `Resume - ${safeFileNamePart(content.name)}`

  function handlePdf() {
    if (!pdf) return
    downloadBlob(`${fileName}.pdf`, pdf)
    toast.success('Resume downloaded as a PDF')
  }

  async function handleWord() {
    setIsPreparing(true)
    try {
      // The Word library only loads for people who ask for a Word file.
      const { renderResumeDocx } = await import('../lib/render-resume-docx')
      downloadBlob(`${fileName}.docx`, await renderResumeDocx(content, format))
      toast.success('Resume downloaded as a Word file')
    } catch (caught) {
      toast.error('Could not create the Word file', {
        description: caught instanceof Error ? caught.message : undefined
      })
    } finally {
      setIsPreparing(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" disabled={isDisabled} isLoading={isPreparing}>
          <Download className="size-3.5" />
          Download Resume
          <ChevronDown className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={handlePdf} disabled={!pdf}>
          <FileText className="size-4" />
          Download as PDF
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void handleWord()}>
          <FileType className="size-4" />
          Download as Word (.docx)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
