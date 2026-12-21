import type { Role } from '~/data/experience'
import type { Profile } from '~/data/profile'
import type { Recommendation } from '~/data/recommendations'

/**
 * Content the real `app/data/` cannot supply, so a component that prints copy
 * of its own fails. A test passes the values it depends on as overrides, which
 * keeps them in sight of its assertion.
 */

/** @example profileFixture({ stack: [] }) // a Profile that lists no stack */
export function profileFixture(overrides: Partial<Profile> = {}): Profile {
  return {
    name: 'Wilhelmina Ashgrove',
    headline: 'Systems plumber',
    tagline: 'Unblocks the pipes nobody else will crawl into.',
    location: 'Reykjavík',
    intro: 'Works with teams whose build takes longer than their standup.',
    email: 'wilhelmina@example.test',
    availability: { open: true, label: 'Free from the equinox' },
    links: {
      github: 'https://example.test/gh-ashgrove',
      linkedin: 'https://example.test/li-ashgrove',
      repo: 'https://example.test/repo-ashgrove',
    },
    stack: ['duct tape', 'a longer wrench'],
    background: ['Learned plumbing from a lighthouse keeper.'],
    skills: ['soldering'],
    education: {
      degree: 'Licence in Hydraulics',
      faculty: 'Faculty of Water',
      institution: 'University of Reykjavík',
      year: '1991',
    },
    ...overrides,
  }
}

/** @example roleFixture({ to: null }) // a Role still held */
export function roleFixture(overrides: Partial<Role> = {}): Role {
  return {
    slug: 'kiln-and-ash',
    company: 'Kiln & Ash',
    title: 'Kiln technician',
    from: '1998-03',
    to: '2001-06',
    summary: 'Rebuilt the firing schedule so nothing cracked on the way down.',
    account: ['Spent three winters learning what cooling too fast does to glaze.'],
    stack: ['pyrometry', 'cone packs'],
    ...overrides,
  }
}

/** @example recommendationFixture({ name: 'Dagny Vole' }) // the same quote, by someone else */
export function recommendationFixture(overrides: Partial<Recommendation> = {}): Recommendation {
  return {
    quote: ['He rewired the kiln and never once mentioned it afterwards.'],
    name: 'Ingrid Vole',
    title: 'Kiln foreman',
    company: 'Kiln & Ash',
    ...overrides,
  }
}
