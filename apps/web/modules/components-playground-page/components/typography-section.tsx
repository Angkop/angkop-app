import { Heading, Numeral, Text } from '@/components/common/typography'
import { PlaygroundSection, Variant } from './playground-section'

export function TypographySection() {
  return (
    <PlaygroundSection
      id='typography'
      title='Typography'
      description='Headings and numbers always go through Heading and Numeral. Body text and captions use Text or the scale steps text-sm, text-xs and text-2xs. Arbitrary sizes such as text-[11px] are never used: the in-between sizes are tokens in globals.css (text-2xs, text-md, text-hero).'
    >
      <Variant label='Hero: one big title on a detail page' usage={'<Heading as="h1" variant="hero" />'} wide>
        <Heading as='h3' variant='hero'>
          Junior Frontend Engineer at a long company name that wraps
        </Heading>
      </Variant>
      <Variant label='Page: the page title, once per page' usage={'<Heading as="h1" variant="page" /> (PageHeader)'}>
        <Heading as='h3' variant='page'>
          Applications
        </Heading>
      </Variant>
      <Variant label='Title: a card, sheet or step title' usage={'<Heading as="h3" variant="title" />'}>
        <Heading as='h3' variant='title'>
          Why this is a match
        </Heading>
      </Variant>
      <Variant label='Section and subsection' usage={'<Heading /> and <Heading variant="subsection" />'}>
        <div className='space-y-2'>
          <Heading as='h3'>Application Pipeline</Heading>
          <Heading as='h4' variant='subsection'>
            Skills
          </Heading>
        </div>
      </Variant>
      <Variant label='Text' usage={'<Text variant="body | muted | caption | micro" />'}>
        <div className='space-y-1'>
          <Text>Body: the default for sentences.</Text>
          <Text variant='muted'>Muted: descriptions and secondary lines.</Text>
          <Text variant='caption'>Caption: help text, counts and dates.</Text>
          <Text variant='micro'>Micro: a unit under a number</Text>
        </div>
      </Variant>
      <Variant label='Numerals' usage={'<Numeral size="sm | lg" />'}>
        <div className='flex items-end gap-6'>
          <Numeral size='lg'>128</Numeral>
          <Numeral>87%</Numeral>
        </div>
      </Variant>
      <Variant label='Documented exceptions' usage='No Heading component' wide>
        <Text variant='muted'>
          The sign-in headline keeps its own h1 because it animates in word by word; it still uses the text-hero
          token. The dashboard&apos;s &quot;Next best move&quot; heading is a pill label, styled as a badge.
        </Text>
      </Variant>
    </PlaygroundSection>
  )
}
