import type { Profile } from '~/data/profile'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { profileFixture } from '~~/test/nuxt/content'
import { en } from '~~/test/nuxt/messages'
import { roleOf } from '~~/test/nuxt/text-role'
import Background from '~/components/session/output/Background.vue'

const education = {
  degree: 'Licence in Hydraulics',
  faculty: 'Faculty of Water',
  institution: 'University of Reykjavík',
  year: '1991',
}

function mount(overrides: Partial<Profile> = {}) {
  return mountSuspended(Background, {
    props: {
      profile: profileFixture(overrides),
    },
  })
}

describe('background output', () => {
  it('prints each paragraph of the story as its own paragraph, in order', async () => {
    const component = await mount({
      background: [
        'Learned plumbing from a lighthouse keeper.',
        'Moved inland when the light went automatic.',
      ],
    })

    const paragraphs = component.findAll('p').map(paragraph => paragraph.text())
    const first = paragraphs.indexOf('Learned plumbing from a lighthouse keeper.')
    expect(paragraphs.slice(first, first + 2)).toEqual([
      'Learned plumbing from a lighthouse keeper.',
      'Moved inland when the light went automatic.',
    ])
  })

  it('joins the skills with a middle dot', async () => {
    const component = await mount({
      skills: ['soldering', 'patience', 'flux'],
    })

    expect(component.text()).toContain('soldering · patience · flux')
  })

  it('prints every field of the education', async () => {
    const component = await mount({ education })

    const text = component.text()
    expect([
      'Licence in Hydraulics',
      'Faculty of Water',
      'University of Reykjavík · 1991',
    ].filter(field => !text.includes(field))).toEqual([])
  })

  it('reads story, then skills, then education', async () => {
    const component = await mount({
      background: ['Moved inland when the light went automatic.'],
      skills: ['soldering'],
      education,
    })

    const text = component.text()
    const positions = [
      'Moved inland',
      'soldering',
      'Licence in Hydraulics',
    ].map(value => text.indexOf(value))
    const printed = positions.filter(position => position > -1)
    expect(positions).toEqual(printed.toSorted((a, b) => a - b))
  })

  it('prints nothing of the Profile that belongs to whoami or the Colophon', async () => {
    const component = await mount({
      headline: 'Systems plumber',
      tagline: 'Unblocks the pipes nobody else will crawl into.',
      stack: ['fortran', 'cobol'],
    })

    const text = component.text()
    expect([
      'Systems plumber',
      'Unblocks the pipes',
      'fortran',
      'Pavel Padron',
    ].filter(fact => text.includes(fact))).toEqual([])
  })

  it('holds no placeholder markers of its own', async () => {
    const component = await mount()

    expect(component.findAll('[data-placeholder]')).toHaveLength(0)
  })

  describe('empty lists', () => {
    it('still prints the skills and education when the story is empty', async () => {
      const component = await mount({
        background: [],
        skills: ['soldering'],
        education,
      })

      const text = component.text()
      expect(['soldering', 'Licence in Hydraulics'].filter(field => !text.includes(field)))
        .toEqual([])
    })

    it('labels the skills when there are some, and drops the label with them when there are none', async () => {
      const withSkills = await mount({
        skills: ['soldering'],
      })
      const without = await mount({ skills: [], education })

      expect({
        labelledWithSkills: withSkills.text().includes(en.background.skills),
        labelledWithout: without.text().includes(en.background.skills),
        educationWithout: without.text().includes('Licence in Hydraulics'),
      }).toEqual({ labelledWithSkills: true, labelledWithout: false, educationWithout: true })
    })
  })

  describe('text roles', () => {
    it('sets the story and degree as prose, the labels as labels, the rest as chrome', async () => {
      const component = await mount({
        background: ['Learned plumbing from a lighthouse keeper.'],
        skills: ['soldering'],
        education,
      })

      expect({
        story: roleOf(component, 'p', 'Learned plumbing'),
        degree: roleOf(component, 'p', 'Licence in Hydraulics'),
        skillsLabel: roleOf(component, 'p', en.background.skills),
        educationLabel: roleOf(component, 'p', en.background.education),
        skills: roleOf(component, 'p', 'soldering'),
        faculty: roleOf(component, 'p', 'Faculty of Water'),
        university: roleOf(component, 'p', 'University of Reykjavík'),
      }).toEqual({
        story: 'text-body',
        degree: 'text-body',
        skillsLabel: 'text-muted',
        educationLabel: 'text-muted',
        skills: 'text-subtle',
        faculty: 'text-subtle',
        university: 'text-subtle',
      })
    })
  })
})
