import { cookies } from 'next/headers';
import { getUserBySessionToken, SESSION_COOKIE_NAME } from './auth';
import type { User } from './types';

export async function getSessionUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getUserBySessionToken(token);
}
