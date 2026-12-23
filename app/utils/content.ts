import type { Role, RoleProse } from '#data/experience'
import type { Profile } from '#data/profile'
import type { Recommendation } from '#data/recommendations'
import type { RoleTechnology } from '#data/technology'
import { roles as enRoles } from '#data/en/experience'
import { profile as enProfile } from '#data/en/profile'
import { roles as esRoles } from '#data/es/experience'
import { profile as esProfile } from '#data/es/profile'
import { recommendations } from '#data/recommendations'
import { profileTechnology, roleTechnology } from '#data/technology'

/** What the site says about Pavel, in one Locale. */
export interface Content {
  code: ReturnType<typeof written>[number]['code']
  profile: Profile
  roles: Role[]
  /** The same in every Locale: a quote is printed as its author wrote it. */
  recommendations: Recommendation[]
}

/**
 * Every Locale that has Content, in the order they were added. A new Locale is
 * one entry here and a folder under `app/data/`; the first entry is the
 * fallback.
 */
export function written() {
  return [
    { code: 'en' as const, profile: enProfile, roles: enRoles },
    { code: 'es' as const, profile: esProfile, roles: esRoles },
  ]
}

/**
 * Each Locale's prose, joined with the technology names and Recommendations
 * they all share.
 */
export function contents(): Content[] {
  return written().map(({ code, profile, roles }) => ({
    code,
    profile: {
      ...profile,
      ...profileTechnology,
    } satisfies Profile,
    roles: roles.map(role => joinTechnology(role, roleTechnology[role.slug])),
    recommendations,
  }))
}

/**
 * Technology that no phase claims is dropped here without an error, and fails
 * `test/unit/content.test.ts`.
 *
 * @example joinTechnology(role, { stack: [] }) // throws 'rogue-fitness: no technology for "Kiln", "Phase 1"'
 */
export function joinTechnology(role: RoleProse, { stack, history }: RoleTechnology): Role {
  return {
    ...role,
    stack,
    history: role.history?.map((project, projectIndex) => ({
      name: project.name,
      phases: project.phases.map((phase, phaseIndex) => {
        const tech = history?.[projectIndex]?.[phaseIndex]
        if (!tech)
          throw new Error(`${role.slug}: no technology for "${project.name}", "${phase.name}"`)

        return { name: phase.name, tech }
      }),
    })),
  }
}

/**
 * A Locale code reaches here as a plain string from the route, so it is looked
 * up rather than asserted into the union; one that has no Content prints the
 * first Locale's rather than nothing.
 *
 * @example contentFor('fr') // the 'en' Content
 */
export function contentFor(code: string): Content {
  const all = contents()
  return all.find(set => set.code === code) ?? all[0]!
}
