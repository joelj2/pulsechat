import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { getDb } from '@/lib/db';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const name = typeof body.name === 'string' ? body.name.trim() : user.name;
  const about = typeof body.about === 'string' ? body.about.trim() : user.about;
  const avatarColor =
    typeof body.avatar_color === 'string' ? body.avatar_color.trim() : user.avatar_color;

  if (!name) {
    return NextResponse.json({ error: 'Name cannot be empty' }, { status: 400 });
  }

  const db = await getDb();
  await db.execute({
    sql: 'UPDATE users SET name = ?, about = ?, avatar_color = ? WHERE id = ?',
    args: [name, about || 'Hey there! I am using PulseChat.', avatarColor, user.id],
  });

  const updatedRes = await db.execute({
    sql: 'SELECT * FROM users WHERE id = ?',
    args: [user.id],
  });
  const updated = updatedRes.rows[0] ? { ...updatedRes.rows[0] } : null;

  return NextResponse.json({ user: updated });
}
