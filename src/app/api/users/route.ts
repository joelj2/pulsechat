import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { getDb } from '@/lib/db';

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const db = await getDb();

  if (!q) {
    const res = await db.execute({
      sql: `
        SELECT id, phone, name, about, avatar_color, is_online, last_seen
        FROM users
        WHERE id != ?
        ORDER BY is_online DESC, name ASC, phone ASC
        LIMIT 50
      `,
      args: [user.id],
    });
    return NextResponse.json({ users: res.rows.map((r) => ({ ...r })) });
  }

  const like = `%${q}%`;
  const res = await db.execute({
    sql: `
      SELECT id, phone, name, about, avatar_color, is_online, last_seen
      FROM users
      WHERE id != ? AND (phone LIKE ? OR name LIKE ?)
      ORDER BY is_online DESC, name ASC, phone ASC
      LIMIT 30
    `,
    args: [user.id, like, like],
  });

  return NextResponse.json({ users: res.rows.map((r) => ({ ...r })) });
}
