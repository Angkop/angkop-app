import type { Messages } from 'next-intl'

export type MessageTree = { [key: string]: string | MessageTree | undefined }

type DeepPartial<Tree> = {
  [Key in keyof Tree]?: Tree[Key] extends string ? string : DeepPartial<Tree[Key]>
}

export type DeepPartialMessages = DeepPartial<Messages>
