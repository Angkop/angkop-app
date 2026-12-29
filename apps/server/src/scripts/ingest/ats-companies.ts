// Employers with Philippine roles whose ATS careers boards we read, keyed by ATS. Each slug
// was checked to return a live public board. The list is kept here in code, not fetched at run
// time, so every change to it shows up in review.
//
// A slug that starts failing is logged and skipped by the ingest. Remove it here once it has
// been dead for a few runs.
//
// The four ATSs the browser extension also supports live in @angkop/shared, because the web
// app's Job Sites page links to the same boards.
import type { AtsCompany } from '@angkop/shared'

export { ASHBY_COMPANIES, GREENHOUSE_COMPANIES, LEVER_COMPANIES, WORKABLE_COMPANIES } from '@angkop/shared'

export const MANATAL_COMPANIES: AtsCompany[] = [
  { name: 'Ajinomoto Philippines', slug: 'ajinomoto' },
  { name: 'Aleph Talent Solutions', slug: 'aleph-talent-solutions-corporation' },
  { name: 'Austal Philippines', slug: 'austal-philippines' },
  { name: 'BillEase', slug: 'billease' },
  { name: 'Bizbloqs Management Solutions PH', slug: 'bizbloqs-management-solutions-philippines-inc' },
  { name: 'CloudEats', slug: 'cloudeats' },
  { name: 'Eastvantage', slug: 'eastvantage' },
  { name: 'EastWest Bank', slug: 'eastwest-bank' },
  { name: 'EastWest BPO', slug: 'eastwestbpo' },
  { name: 'Eskwelabs', slug: 'eskwelabs' },
  { name: 'Esquire Financing', slug: 'esquire' },
  { name: 'GPC Philippines', slug: 'gpc-philippines-corporation' },
  { name: 'GUS Education Philippines', slug: 'gus-education-ph' },
  { name: 'HawodTech Solutions', slug: 'hawodtech' },
  { name: 'HRTX', slug: 'hrtx-careers' },
  { name: 'Jollibee Foods Corporation', slug: 'jollibee-foods-corporation' },
  { name: 'KMC Savills', slug: 'kmc-savills-inc' },
  { name: 'KMC Solutions', slug: 'kmc-solutions-inc' },
  { name: 'MR DIY Philippines', slug: 'mr-diy-philippines' },
  { name: 'Niv Della Beauty Innovations', slug: 'nivdella' },
  { name: 'OpsArmy', slug: 'opsarmy' },
  { name: 'Otsuka Philippines', slug: 'otsuka-philippines-pharmaceutical-inc-2' },
  { name: 'Pepper Money UK - Philippines Branch', slug: 'pmb-uk-philippine-branch' },
  { name: 'Philippine Span Asia Carrier', slug: 'psacc' },
  { name: 'Propel Manila', slug: 'propelmanila' },
  { name: 'Q2 HR Solutions', slug: 'q2hrsolutions' },
  { name: 'Remote Employee PH', slug: 'remote-employee-ph' },
  { name: 'Siegen HR Solutions', slug: 'siegensolutions' },
  { name: 'Smartsourcing', slug: 'smartsourcing-bpo' },
  { name: 'Sprout Solutions', slug: 'sprout-solutions-phil-inc' },
  { name: 'STAFFVIRTUAL', slug: 'staffvirtualph' },
  { name: 'Sunnies', slug: 'sunnies-inc' },
  { name: 'TASQ Staffing Solutions', slug: 'tasq-staffing-solutions' },
  { name: 'Toyota Motor Philippines', slug: 'toyota-motor-philippines-corporation' },
  { name: 'Trinity Workforce Solutions', slug: 'trinity-workforce-solutions' },
  { name: 'Universal Leaf Philippines', slug: 'universal-leaf' },
  { name: 'UpSkill MNL', slug: 'upskillmnlinc' },
  { name: 'weSource', slug: 'wesource' }
]

export const RECRUITEE_COMPANIES: AtsCompany[] = [
  { name: 'cbs APAC', slug: 'cbsapac' },
  { name: 'Cygnific', slug: 'cygnific26' },
  { name: 'Delta Capita', slug: 'careersdeltacapita' },
  { name: 'Hostaway', slug: 'hostaway' },
  { name: 'LawAdvisor', slug: 'lawadvisor' },
  { name: 'Lomography', slug: 'lomography' }
]

export const TEAMTAILOR_COMPANIES: AtsCompany[] = [
  { name: 'Bernhard Schulte Shipmanagement', slug: 'bsm' },
  { name: 'Cartrack', slug: 'cartrackasiacareerpage' },
  { name: 'RecruitGo', slug: 'recruitgo' },
  { name: 'Satellite Office', slug: 'satelliteoffice-1742766257' }
]

export const PINPOINT_COMPANIES: AtsCompany[] = [
  { name: 'Anthesis Group', slug: 'anthesisgroup' },
  { name: 'Magic', slug: 'magic' },
  { name: 'Spiralyze', slug: 'spiralyze' }
]

export const BAMBOOHR_COMPANIES: AtsCompany[] = [
  { name: 'Expedock', slug: 'expedock' },
  { name: 'Kumu', slug: 'kumu' },
  { name: 'Yempo', slug: 'yempo' }
]

export const RIPPLING_COMPANIES: AtsCompany[] = [
  { name: 'Amplify', slug: 'thisisamplify' },
  { name: 'FGC+', slug: 'fgcplus' },
  { name: 'Maven Roofing', slug: 'maven-roofing' },
  { name: 'Workstreet', slug: 'workstreet' }
]
