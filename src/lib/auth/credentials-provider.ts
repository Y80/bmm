import CredentialsController, { InvalidCredentialsError } from '@/controllers/Credentials.controller'
import { to } from '@/utils'
import CredentialsProvider from 'next-auth/providers/credentials'
import { zodSchemas } from '../zod'

export const credentialsProvider = CredentialsProvider({
  credentials: {
    email: { label: '邮箱', type: 'email' },
    password: { label: '密码', type: 'password' },
  },
  async authorize(credentials) {
    const result = zodSchemas.userCredential.safeParse(credentials)
    if (!result.success) return null
    const [err, user] = await to(CredentialsController.verify(result.data))
    if (err instanceof InvalidCredentialsError) return null
    if (err) throw err
    return {
      ...user,
      role: user.role!,
      isAdmin: user.role === 'admin',
    }
  },
})
