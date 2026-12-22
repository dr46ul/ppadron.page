import type { RoleProse } from '../../app/data/experience'
import { describe, expect, it } from 'vitest'
import { roles as enRoles } from '../../app/data/en/experience'
import { profile as esProfile } from '../../app/data/es/profile'
import { recommendations } from '../../app/data/recommendations'
import { profileTechnology, roleTechnology } from '../../app/data/technology'
import { contentFor, contents, joinTechnology } from '../../app/utils/content'

describe('contentFor', () => {
  it('finds the Content of a Locale in the Locale list', () => {
    expect(contentFor('en')).toEqual(contents()[0])
  })

  it('finds Spanish as its own Content, not English\'s', () => {
    expect(contentFor('es').profile.intro).toBe(esProfile.intro)
  })

  it('falls back to English for a code that is not a Locale', () => {
    expect(contentFor('xx').code).toBe('en')
  })

  it('hands every Locale the same Recommendations', () => {
    expect(['en', 'es'].map(code => contentFor(code).recommendations))
      .toEqual([recommendations, recommendations])
  })

  it('joins the shared stack onto each Role', () => {
    expect(contentFor('en').roles.map(role => role.stack)).toEqual(
      enRoles.map(role => roleTechnology[role.slug].stack),
    )
  })

  it('joins the shared technology names onto the Profile', () => {
    const { profile } = contentFor('en')

    expect({ stack: profile.stack, skills: profile.skills }).toEqual(profileTechnology)
  })

  it('joins the technology of a Role\'s phases', () => {
    const roles = contentFor('en').roles
    const technology = roles.map(role => role.history?.map(project => project.phases.map(phase => phase.tech)))

    expect(technology).toEqual(enRoles.map(role => roleTechnology[role.slug].history))
  })
})

describe('joinTechnology', () => {
  const role: RoleProse = {
    slug: 'rogue-fitness',
    company: 'Acme',
    title: 'Potter',
    from: '2011-01',
    to: null,
    summary: 'Threw bowls.',
    account: [],
    history: [
      {
        name: 'Kiln',
        phases: [
          { name: 'Phase 1' },
          { name: 'Phase 2' },
        ],
      },
      {
        name: 'Wheel',
        phases: [
          { name: 'Phase 1' },
        ],
      },
    ],
  }

  it('names the Role, project and phase when a project has no technology', () => {
    expect(() => joinTechnology(role, {
      stack: [],
      history: [
        [
          ['Clay'],
          ['Glaze'],
        ],
      ],
    }))
      .toThrow(new Error('rogue-fitness: no technology for "Wheel", "Phase 1"'))
  })

  it('names the Role, project and phase when a phase has no technology', () => {
    expect(() => joinTechnology(role, {
      stack: [],
      history: [
        [
          ['Clay'],
        ],
        [
          ['Clay'],
        ],
      ],
    }))
      .toThrow(new Error('rogue-fitness: no technology for "Kiln", "Phase 2"'))
  })

  it('names the first phase when the Role has no technology history at all', () => {
    expect(() => joinTechnology(role, { stack: [] }))
      .toThrow(new Error('rogue-fitness: no technology for "Kiln", "Phase 1"'))
  })
})
