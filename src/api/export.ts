import { Hono } from 'hono'
import { adminToken, type SessionVariables } from './session-token.ts'
import { User } from './models/user.ts'
import { getUserBallot } from './models/ballot.ts'
import {
  getPasskeysForUser,
  type PasskeyExport,
  toPasskeyExport,
} from './models/passkey.ts'

const app = new Hono<{ Variables: SessionVariables }>()
  .use('/*', adminToken)
  .get('/user', async (c) => {
    const kv = c.get('kv')
    const users: Record<string, User> = {}
    for await (const entry of kv.list({ prefix: ['user'] })) {
      const maybeUser = User.safeParse(entry.value)
      if (!maybeUser.success) {
        console.warn(
          `Failed to parse user for ${entry.key}:`,
          maybeUser.error,
        )
        continue
      }
      const userId = entry.key.at(-1) as string
      if (userId !== maybeUser.data.id) {
        console.warn(
          `User ID mismatch for ${entry.key}: expected ${userId}, got ${maybeUser.data.id}`,
        )
        continue
      }
      users[userId] = maybeUser.data
    }
    return c.json({ users }, 200)
  })
  .get('/user/:userId', async (c) => {
    const kv = c.get('kv')
    const userId = c.req.param('userId')
    if (!userId) {
      return c.json({ error: 'Missing userId' }, 400)
    }
    const entry = await kv.get(['user', userId])
    if (!entry) {
      return c.json({ error: 'User not found' }, 404)
    }
    const maybeUser = User.safeParse(entry)
    if (!maybeUser.success) {
      console.warn(
        `Failed to parse user for ${userId}:`,
        maybeUser.error,
      )
      return c.json({ error: 'Failed to parse user' }, 500)
    }
    return c.json(maybeUser.data, 200)
  })
  .get('/user/:userId/ballot', async (c) => {
    const kv = c.get('kv')
    const userId = c.req.param('userId')
    if (!userId) {
      return c.json({ error: 'Missing userId' }, 400)
    }
    const entry = await getUserBallot(kv, userId)
    if (!entry.success) {
      return c.json({ error: 'Ballot not found' }, 404)
    }
    return c.json(entry.data, 200)
  })
  .get('/user/:userId/passkeys', async (c) => {
    const kv = c.get('kv')
    const userId = c.req.param('userId')
    if (!userId) {
      return c.json({ error: 'Missing userId' }, 400)
    }
    const passkeys: PasskeyExport[] = []
    for await (const passkey of getPasskeysForUser(kv, userId)) {
      passkeys.push(toPasskeyExport(passkey.value))
    }
    return c.json({ passkeys }, 200)
  })

export default app
