import { describe, expect, it } from 'vitest'
import { commands, complete, interpret } from '../../../app/utils/shell'

/** Names the real Content and Locales do not have: the shell only knows what it is handed. */
const roleSlugs = ['kiln-and-ash', 'kelp-and-tar']
const localeCodes = ['xx', 'yy']

function read(line: string) {
  return interpret(line, { roleSlugs, localeCodes })
}

describe('interpret', () => {
  it.each([
    [
      'whoami',
      { output: 'whoami', think: 260 },
    ],
    [
      'cat ~/about',
      { output: 'background', think: 440 },
    ],
    [
      'ls ~/experience',
      { output: 'experience', think: 380 },
    ],
    [
      'cat ~/recommendations',
      { output: 'recommendations', think: 540 },
    ],
    [
      'mail pavel',
      { output: 'contact', think: 660 },
    ],
    [
      'cat ~/colophon',
      { output: 'colophon', think: 480 },
    ],
    [
      'help',
      { output: 'help', think: 180 },
    ],
  ])('prints what `%s` asks for, after its own beat', (line, printed) => {
    expect(read(line)).toEqual({
      kind: 'print',
      roleName: '',
      found: true,
      ...printed,
    })
  })

  it.each([
    [
      'whoami',
      ['me'],
    ],
    [
      'background',
      ['about'],
    ],
    [
      'experience',
      ['experience', 'work', 'ls'],
    ],
    [
      'recommendations',
      ['recommendations', 'rec'],
    ],
    [
      'contact',
      ['contact', 'mail', 'email'],
    ],
    [
      'colophon',
      ['colophon', 'source'],
    ],
    [
      'help',
      ['?', 'man'],
    ],
  ])('prints %s for what a Visitor is likely to type instead', (output, lines) => {
    expect(lines.map(read)).toEqual(lines.map(() => expect.objectContaining({ kind: 'print', output, found: true })))
  })

  it('reads a line whatever its case and the space around it', () => {
    expect([
      '  HELP ',
      'WoRk',
      'Theme LIGHT',
      'Lang YY',
      'CLEAR',
    ].map(read)).toEqual([
      expect.objectContaining({ output: 'help' }),
      expect.objectContaining({ output: 'experience' }),
      { kind: 'theme', choice: 'light' },
      { kind: 'lang', locale: 'yy' },
      { kind: 'clear' },
    ])
  })

  it.each([
    [
      'reset',
      { kind: 'reset' },
    ],
    [
      'restart',
      { kind: 'reset' },
    ],
    [
      'clear',
      { kind: 'clear' },
    ],
    [
      'theme',
      { kind: 'theme', choice: 'toggle' },
    ],
    [
      'theme --light',
      { kind: 'theme', choice: 'light' },
    ],
    [
      'theme --dark',
      { kind: 'theme', choice: 'dark' },
    ],
    [
      'theme --system',
      { kind: 'theme', choice: 'system' },
    ],
    [
      'theme light',
      { kind: 'theme', choice: 'light' },
    ],
    [
      'theme dark',
      { kind: 'theme', choice: 'dark' },
    ],
    [
      'light',
      { kind: 'theme', choice: 'light' },
    ],
    [
      'dark',
      { kind: 'theme', choice: 'dark' },
    ],
    [
      'lang',
      { kind: 'lang', locale: 'next' },
    ],
    [
      'lang xx',
      { kind: 'lang', locale: 'xx' },
    ],
  ])('acts on the Session for `%s`', (line, action) => {
    expect(read(line)).toEqual(action)
  })

  it.each([
    ['a word it does not have', 'sudo rm -rf /'],
    ['nothing at all', ''],
    ['a theme it does not have', 'theme sepia'],
    ['a Locale it does not have', 'lang fr'],
    ['a directory rather than a file', 'cat ~/experience'],
    ['a path that only starts the same', 'cat ~/experienced/kiln-and-ash'],
    ['another program', 'rm ~/experience/kiln-and-ash'],
    ['the name of a property every object has', 'constructor'],
    ['the name of the prototype', '__proto__'],
  ])('looks for %s before calling it unknown', (_, line) => {
    expect(read(line)).toEqual({
      kind: 'print',
      output: 'unknown',
      roleName: '',
      think: 300,
      found: false,
    })
  })

  it('finds the Role a path names, whatever its case', () => {
    expect(read('CAT ~/Experience/KILN-and-Ash'))
      .toEqual({
        kind: 'print',
        output: 'role-detail',
        roleName: 'kiln-and-ash',
        think: 480,
        found: true,
      })
  })

  it.each([
    ['cat ~/experience/Nowhere-Inc', 'Nowhere-Inc'],
    ['cat ~/experience/', ''],
  ])('answers `%s` with the name as typed, for Role detail to say it has no such file', (line, roleName) => {
    expect(read(line)).toEqual({
      kind: 'print',
      output: 'role-detail',
      roleName,
      think: 480,
      found: false,
    })
  })
})

describe('complete', () => {
  it.each([
    ['an alias', 'reco', 'recommendations'],
    ['an alias of a meta command', 'rest', 'restart'],
    ['a theme named on its own', 'dar', 'dark'],
    ['a line part-typed in another case', 'RECO', 'recommendations'],
    ['a case-fix, because it would change the prompt', 'WHOAMI', 'whoami'],
    ['a canonical spelling, spaces and all', 'cat ~/r', 'cat ~/recommendations'],
    ['another file beside the Roles', 'cat ~/a', 'cat ~/about'],
    ['`reset`', 'res', 'reset'],
    ['`theme`', 'the', 'theme'],
    ['`lang`', 'lan', 'lang'],
    // `clear` and `contact` start with c too, but a completion should teach
    // the real spelling rather than the shortcut.
    ['a canonical spelling before a meta command or an alias', 'c', 'cat ~/about'],
    ['the path of a Role', 'cat ~/experience/ke', 'cat ~/experience/kelp-and-tar'],
    ['the first Role for a bare directory', 'cat ~/experience/', 'cat ~/experience/kiln-and-ash'],
  ])('offers %s', (_, typed, offered) => {
    expect(complete(typed, { roleSlugs })).toBe(offered)
  })

  it.each([
    ['an empty prompt', ''],
    ['whitespace', '  '],
    ['text that matches nothing', 'zzz'],
    ['a prompt already complete', 'whoami'],
    ['a Role path already complete', 'cat ~/experience/kiln-and-ash'],
    ['a Role it was not handed', 'cat ~/experience/z'],
    ['a theme flag', 'theme --d'],
    ['a Locale code', 'lang x'],
  ])('has nothing to offer for %s', (_, typed) => {
    expect(complete(typed, { roleSlugs })).toBeUndefined()
  })
})

describe('commands', () => {
  it('lists every Command in the order Help and the Command palette print them', () => {
    expect(commands.map(command => command.output)).toEqual([
      'whoami',
      'background',
      'experience',
      'recommendations',
      'contact',
      'colophon',
      'help',
    ])
  })
})
