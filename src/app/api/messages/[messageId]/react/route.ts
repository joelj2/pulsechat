import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { getDb } from '@/lib/db';
import { triggerRealtime } from '@/lib/pusher-server';
import type { ReactionItem } from '@/lib/types';

export async function POST(
  req: Request,
  context: { params: Promise<{ messageId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { messageId } = await context.params;
  const body = await req.json();
  const emoji = String(body.emoji || '').trim();
  if (!emoji) {
    return NextResponse.json({ error: 'Emoji is required' }, { status: 400 });
  }

  const db = await getDb();
  const msgRes = await db.execute({
    sql: 'SELECT chat_id FROM messages WHERE id = ?',
    args: [messageId],
  });
  const msg = msgRes.rows[0] as unknown as { chat_id: string } | undefined;
  if (!msg) {
    return NextResponse.json({ error: 'Message not found' }, { status: 404 });
  }

  const memCheck = await db.execute({
    sql: 'SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?',
    args: [msg.chat_id, user.id],
  });
  if (memCheck.rows.length === 0) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const existingRes = await db.execute({
    sql: 'SELECT emoji FROM message_reactions WHERE message_id = ? AND user_id = ?',
    args: [messageId, user.id],
  });
  const existing = existingRes.rows[0] as unknown as { emoji: string } | undefined;

  if (existing?.emoji === emoji) {
    await db.execute({
      sql: 'DELETE FROM message_reactions WHERE message_id = ? AND user_id = ?',
      args: [messageId, user.id],
    });
  } else {
    await db.execute({
      sql: `
        INSERT INTO message_reactions (message_id, user_id, emoji, created_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(message_id, user_id) DO UPDATE SET emoji = excluded.emoji, created_at = excluded.created_at
      `,
      args: [messageId, user.id, emoji, Date.now()],
    });
  }

  const reactRes = await db.execute({
    sql: `
      SELECT r.emoji, r.user_id, u.name AS user_name
      FROM message_reactions r
      JOIN users u ON u.id = r.user_id
      WHERE r.message_id = ?
      ORDER BY r.created_at ASC
    `,
    args: [messageId],
  });
  const reactions = reactRes.rows.map((r) => ({ ...r })) as unknown as ReactionItem[];

  await triggerRealtime(`chat-${msg.chat_id}`, 'message:reaction', {
    chatId: msg.chat_id,
    messageId,
    reactions,
  });

  return NextResponse.json({ ok: true, reactions });
}
