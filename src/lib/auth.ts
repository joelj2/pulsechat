import crypto from 'node:crypto';
import { getDb, pickAvatarColor } from './db';
import type { User } from './types';

export const SESSION_COOKIE_NAME = 'chat_session';
const OTP_TTL_MS = 10 * 60 * 1000;

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : `+${digits}`;
}

export function isValidPhone(phone: string): boolean {
  return /^\+\d{6,15}$/.test(phone);
}

export async function createOrStoreOtp(
  rawPhone: string
): Promise<{ phone: string; code: string }> {
  const phone = normalizePhone(rawPhone);
  if (!isValidPhone(phone)) {
    throw new Error('Please enter a valid phone number (6-15 digits).');
  }

  const db = await getDb();
  const code = '123456';
  const expiresAt = Date.now() + OTP_TTL_MS;

  await db.execute({
    sql: `
      INSERT INTO otp_codes (phone, code, expires_at)
      VALUES (?, ?, ?)
      ON CONFLICT(phone) DO UPDATE SET code = excluded.code, expires_at = excluded.expires_at
    `,
    args: [phone, code, expiresAt],
  });

  return { phone, code };
}

export async function createSessionForPhone(rawPhone: string): Promise<{
  user: User;
  token: string;
  isNewUser: boolean;
}> {
  const phone = normalizePhone(rawPhone);
  if (!isValidPhone(phone)) {
    throw new Error('Invalid phone number.');
  }

  const db = await getDb();
  const userRes = await db.execute({
    sql: 'SELECT * FROM users WHERE phone = ?',
    args: [phone],
  });
  let user = userRes.rows[0] as unknown as User | undefined;
  let isNewUser = false;
  const now = Date.now();

  if (!user) {
    isNewUser = true;
    const id = crypto.randomUUID();
    const color = pickAvatarColor(phone);
    await db.execute({
      sql: `
        INSERT INTO users (id, phone, name, about, avatar_color, last_seen, is_online, created_at)
        VALUES (?, ?, '', 'Hey there! I am using PulseChat.', ?, ?, 1, ?)
      `,
      args: [id, phone, color, now, now],
    });
    const createdRes = await db.execute({
      sql: 'SELECT * FROM users WHERE id = ?',
      args: [id],
    });
    user = createdRes.rows[0] as unknown as User;
  } else if (!user.name) {
    isNewUser = true;
  }

  const token = crypto.randomBytes(32).toString('hex');
  await db.execute({
    sql: 'INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)',
    args: [token, user.id, now],
  });

  return { user: { ...user }, token, isNewUser };
}

export async function verifyOtpAndCreateSession(
  rawPhone: string,
  code: string
): Promise<{ user: User; token: string; isNewUser: boolean }> {
  const phone = normalizePhone(rawPhone);
  if (!isValidPhone(phone)) {
    throw new Error('Invalid phone number.');
  }

  const db = await getDb();
  const otpRes = await db.execute({
    sql: 'SELECT phone, code, expires_at FROM otp_codes WHERE phone = ?',
    args: [phone],
  });
  const otpRow = otpRes.rows[0] as unknown as
    | { phone: string; code: string; expires_at: number }
    | undefined;

  if (!otpRow || otpRow.code !== code.trim()) {
    throw new Error('Invalid verification code.');
  }

  if (Date.now() > Number(otpRow.expires_at)) {
    throw new Error('Verification code expired. Please request a new one.');
  }

  await db.execute({
    sql: 'DELETE FROM otp_codes WHERE phone = ?',
    args: [phone],
  });

  return createSessionForPhone(phone);
}

export async function getUserBySessionToken(
  token: string | undefined | null
): Promise<User | null> {
  if (!token) return null;
  const db = await getDb();
  const res = await db.execute({
    sql: `
      SELECT u.*
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
    `,
    args: [token],
  });
  const user = res.rows[0] as unknown as User | undefined;
  return user ? { ...user } : null;
}

export async function deleteSessionToken(token: string | undefined | null): Promise<void> {
  if (!token) return;
  const db = await getDb();
  await db.execute({
    sql: 'DELETE FROM sessions WHERE token = ?',
    args: [token],
  });
}
