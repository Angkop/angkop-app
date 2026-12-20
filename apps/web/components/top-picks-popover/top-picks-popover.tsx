'use client'

import { Sparkles } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { TopPicksContent } from './top-picks-content'

// The content, and its query, only mount while the popover is open.
export function TopPicksPopover() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type='button'
          aria-label='View top picks'
          className='flex min-h-11 min-w-11 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md px-2 text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring'
        >
          <Sparkles className='size-5' strokeWidth={1.75} />
          <span className='hidden text-xs leading-none font-normal sm:block'>View Top Picks</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align='end' collisionPadding={16} className='w-96 p-0'>
        <TopPicksContent />
      </PopoverContent>
    </Popover>
  )
}
