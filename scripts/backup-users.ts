// deno-lint-ignore no-import-prefix
import { ProgressBar } from 'jsr:@std/cli@1.0.32/unstable-progress-bar'
import { apiClient } from './api/client.ts'
import { superLogin } from './api/super-login.ts'

// Save the final tally to disk
// You will need to configure environment variable CLUB_SUPER_TOKEN with a super token
// You may configure environment variable CLUB_API_URL to point to a different API URL

const session = await superLogin(
  '01M8MJHSJBNYCZN5PJ0A3SD38W',
  'bot+backup-users@example.com',
  true,
)

console.log('Collecting users…')

const result = await apiClient.export.user.$get({}, {
  headers: {
    Authorization: `Bearer ${session.token}`,
  },
})

if (!result.ok) {
  console.error(result.status, await result.text())
  console.error('Failed to collect users.')
  Deno.exit(1)
}

const { users } = await result.json()
const count = Object.keys(users).length

console.log(`Backing up ${count} users…`)

const progress = new ProgressBar({
  max: count * 2,
})

for (const [id, user] of Object.entries(users)) {
  await Deno.mkdir(`dist/backup/${id}`, { recursive: true })
  await Deno.writeTextFile(
    `dist/backup/${id}/user.json`,
    JSON.stringify(user, null, 2),
  )
  const passkeyResult = await apiClient.export.user[':userId'].passkeys.$get({
    param: { userId: id },
  }, {
    headers: {
      Authorization: `Bearer ${session.token}`,
    },
  })
  const passkeys = passkeyResult.ok ? (await passkeyResult.json()).passkeys : []
  await Deno.writeTextFile(
    `dist/backup/${id}/passkeys.json`,
    JSON.stringify(passkeys, null, 2),
  )
  progress.value += 1

  const ballotResult = await apiClient.export.user[':userId'].ballot.$get({
    param: { userId: id },
  }, {
    headers: {
      Authorization: `Bearer ${session.token}`,
    },
  })
  const ballot = ballotResult.ok ? await ballotResult.json() : {}
  await Deno.writeTextFile(
    `dist/backup/${id}/ballot.json`,
    JSON.stringify(ballot, null, 2),
  )
  progress.value += 1
}

progress.stop()
console.log('Backup complete.')
