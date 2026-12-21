/**
 * Moves an issue's item on the project board to a Status column:
 *
 *   pnpm board review <issue>
 *
 * `review` is the hand-off: run it when the work is ready for Pavel to read.
 * Needs the project scopes on the gh token; see docs/agents/issue-tracker.md.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import process from 'node:process'

const OWNER = 'dr46ul'
const REPO = 'ppadron.page'
const PROJECT = '8'
const COLUMNS = { review: 'Review' }

const [column, issue] = process.argv.slice(2)
const status = COLUMNS[column]
if (!status || !/^\d+$/.test(issue ?? '')) {
  console.error(`usage: pnpm board <${Object.keys(COLUMNS).join('|')}> <issue number>`)
  process.exit(1)
}

// Without the project scope every gh call below fails, and gh's own hint is
// easy to lose in the output of the script that ran it. A token from GH_TOKEN
// lists no scopes, so it goes through and gh has the last word.
const auth = spawnSync('gh', [
  'auth',
  'status',
  '--hostname',
  'github.com',
], { encoding: 'utf8' })
const scopes = `${auth.stdout}${auth.stderr}`.match(/Token scopes: (.*)/)?.[1]
if (scopes && !scopes.includes('\'project\'')) {
  console.error('The gh token lacks the project scope. In a real terminal, not Claude Code\'s ! prefix:')
  console.error('  gh auth refresh -h github.com -s read:project,project')
  process.exit(1)
}

function gh(...args) {
  return JSON.parse(execFileSync('gh', args, { encoding: 'utf8' }))
}

const project = gh('project', 'view', PROJECT, '--owner', OWNER, '--format', 'json')
const { fields } = gh('project', 'field-list', PROJECT, '--owner', OWNER, '--format', 'json')
const field = fields.find(({ name }) => name === 'Status')
const option = field?.options.find(({ name }) => name === status)
if (!option) {
  console.error(`The board has no Status "${status}".`)
  process.exit(1)
}

// Asked of the issue rather than the board: listing the board needs a limit, and
// an issue past it reads as missing.
const { data } = gh(
  'api',
  'graphql',
  '-F',
  `number=${issue}`,
  '-f',
  `query=query($number: Int!) {
    repository(owner: "${OWNER}", name: "${REPO}") {
      issue(number: $number) {
        projectItems(first: 100) { nodes { id project { id } } }
      }
    }
  }`,
)
const item = data.repository.issue.projectItems.nodes.find(node => node.project.id === project.id)
if (!item) {
  console.error(`Issue #${issue} is not on the board.`)
  process.exit(1)
}

execFileSync('gh', [
  'project',
  'item-edit',
  '--project-id',
  project.id,
  '--id',
  item.id,
  '--field-id',
  field.id,
  '--single-select-option-id',
  option.id,
], { stdio: 'inherit' })
console.log(`#${issue} is now "${status}".`)
