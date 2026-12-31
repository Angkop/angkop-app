import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Heading } from '@/components/common/typography'
import { PageHeader } from '@/components/page-header'
import { buttonVariants } from '@/components/ui/button'
import { DELETION_REQUEST_DAYS, PRIVACY_CONTACT_EMAIL, PRIVACY_LAST_UPDATED } from '@/constants/privacy'

// Keep this in step with the code: the Chrome Web Store rejects an extension whose policy, dashboard
// answers and behavior don't match.
export function PrivacyPage() {
  return (
    <article>
      {/* A link and not history.back(): people who open the policy from the store have no page to go back to. */}
      <Link href="/" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'mb-6' })}>
        <ArrowLeft className="size-4" />
        Back to Sign In
      </Link>
      <PageHeader title="Privacy Policy" description={`Last updated ${PRIVACY_LAST_UPDATED}`} />

      <div className="flex flex-col gap-8 text-sm leading-relaxed">
        <p>
          Angkop is a job matching website and browser extension built by a student thesis team at Lyceum of Alabang,
          Philippines. This policy covers both. It explains what we collect, why, who receives it and how to have it
          deleted. We do not sell your data or show ads.
        </p>

        <Section title="What the website collects">
          <List>
            <li>
              <strong>Your account:</strong> your name and email address from Google when you sign in. We never see your
              Google password.
            </li>
            <li>
              <strong>Your profile:</strong> what you enter or import, such as your headline, location, skills, work
              experience, education, projects, certifications, languages, and job and salary preferences.
            </li>
            <li>
              <strong>Your activity:</strong> the jobs you view, save, apply to or dismiss, your application statuses
              and tags, and the courses you save.
            </li>
            <li>
              <strong>What Angkop makes for you:</strong> match scores, skill gaps, explanations and cover letters.
            </li>
            <li>
              <strong>Visit statistics:</strong> the pages opened, the site a visit came from, the country, and the type
              of device and browser. Vercel Web Analytics counts these without cookies. We do not send it your name,
              email address or searches.
            </li>
          </List>
          <p>
            If you import a resume, we read its text to fill in your profile and do not keep the file. The details taken
            from it, which can include your email address and phone number, are kept for up to 90 days so that importing
            the same resume again is faster.
          </p>
        </Section>

        <Section title="What the browser extension collects">
          <p>
            The extension has one purpose: to show how well a job posting matches your Angkop profile, and let you save
            or act on that job. It runs only on Angkop and on job pages hosted by Greenhouse, Lever, Ashby and Workable.
          </p>
          <List>
            <li>
              <strong>The address of the job page you open on those sites.</strong> We remove anything after a question
              mark in the address, and send the rest to Angkop to find the job. The extension does not collect what is
              written on the page, or what you type there.
            </li>
            <li>
              <strong>Your actions on that job:</strong> view, save, apply and dismiss. If Angkop does not have the job
              yet, it is stored only when you save it.
            </li>
            <li>
              <strong>Your Angkop sign-in token,</strong> so scores are yours. It contains your name and email address.
              The extension sends it only to Angkop and keeps it in memory, and it is cleared when you sign out or close
              the browser.
            </li>
          </List>
          <p>
            This means Angkop has a record of the job pages you open on those sites while signed in. The extension does
            not run on any other site, so it does not see the rest of your browsing.
          </p>
          <p>
            The use of information received from Google APIs will adhere to the Chrome Web Store User Data Policy,
            including the Limited Use requirements.
          </p>
        </Section>

        <Section title="How we use it">
          <List>
            <li>To score and rank jobs against your profile, and to find skill gaps and courses.</li>
            <li>
              To improve recommendations. Views, saves, applications and dismissals, linked to an account ID and not
              your name, can be used to train our recommendation model.
            </li>
            <li>To fill in your profile from a resume, explain matches and draft cover letters when you ask.</li>
            <li>To keep Angkop working and secure.</li>
          </List>
          <p>
            Scores are suggestions. We do not send your profile, scores or activity to employers or to the job sites.
          </p>
        </Section>

        <Section title="Google Gemini">
          <p>Some features use Gemini, an AI service from Google. They send it:</p>
          <List>
            <li>
              <strong>Resume import:</strong> the full text of your resume, including any contact details in it.
            </li>
            <li>
              <strong>Cover letters:</strong> your name, your profile background and the job posting.
            </li>
            <li>
              <strong>Match and skill gap explanations:</strong> your profile background, scores, and the jobs and
              courses involved.
            </li>
          </List>
          <p>
            We use the free version of Gemini. Under Google&apos;s terms, Google may use what is sent to improve its
            products, and human reviewers may read it. Google says it is separated from our account before anyone reviews
            it. If you do not want this, fill in your profile by hand instead of importing a resume, leave sensitive
            details out of your profile, and do not use the explanation and cover letter features. Match scores and the
            resume builder do not use Gemini. See the{' '}
            <a
              href="https://ai.google.dev/gemini-api/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4"
            >
              Gemini API terms
            </a>
            .
          </p>
        </Section>

        <Section title="Who else handles it">
          <p>These companies run parts of Angkop for us and process data only so that it works:</p>
          <List>
            <li>Supabase: sign-in and database</li>
            <li>Vercel: website hosting and visit statistics</li>
            <li>Render: server hosting</li>
            <li>Google Cloud: the service that computes matches</li>
            <li>Upstash: short-term storage of scores and imported resume details</li>
            <li>YouTube: receives the name of a skill, without your identity, to find course videos</li>
          </List>
          <p>
            Their servers may be outside the Philippines, and they may keep basic technical logs such as IP addresses. We
            share data with anyone else only if the law requires it. Team members look at an individual person&apos;s
            data only with that person&apos;s permission, to fix a security problem, or if the law requires it.
          </p>
        </Section>

        <Section title="How long we keep it, and how to delete it">
          <p>
            We keep your account data while you use Angkop. Saved scores expire after about 24 hours. When you remove
            something in Angkop, it is hidden right away but stays in our database until you ask us to erase it.
          </p>
          <p>
            To have your account and its data permanently erased, email us from the address you sign in with. We will
            erase it within {DELETION_REQUEST_DAYS} days. We cannot recall what Google already received through Gemini.
            Removing the extension stops its data collection at once.
          </p>
        </Section>

        <Section title="Your rights">
          <p>
            Under the Philippine Data Privacy Act of 2012, you can ask to see, correct, receive a copy of or erase your
            data, and object to how it is used. You can also file a complaint with the National Privacy Commission.
          </p>
        </Section>

        <Section title="Security and age">
          <p>
            Data travels between you and Angkop over encrypted connections, and your profile and activity are available
            only to your own account. No system is perfectly secure. If a breach affects you, we will tell you.
          </p>
          <p>Angkop is for people aged 18 and over.</p>
        </Section>

        <Section title="Changes and contact">
          <p>
            If this policy changes, we will update this page and its date. For questions or requests, email{' '}
            <a href={`mailto:${PRIVACY_CONTACT_EMAIL}`} className="text-primary underline underline-offset-4">
              {PRIVACY_CONTACT_EMAIL}
            </a>
            .
          </p>
        </Section>
      </div>
    </article>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <Heading as="h2" variant="title">
        {title}
      </Heading>
      {children}
    </section>
  )
}

function List({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5">{children}</ul>
}
