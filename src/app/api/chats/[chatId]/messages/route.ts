import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { getDb } from '@/lib/db';
import { getChatMessages, getMessageById } from '@/lib/chat-queries';
import { triggerRealtime } from '@/lib/pusher-server';

export async function GET(
  _req: Request,
  context: { params: Promise<{ chatId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { chatId } = await context.params;
  const messages = await getChatMessages(chatId, user.id);
  return NextResponse.json({ messages });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ chatId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { chatId } = await context.params;
  const body = await req.json();
  const content = String(body.content || '').trim();
  const replyToId = typeof body.replyToId === 'string' ? body.replyToId : null;

  if (!content) {
    return NextResponse.json({ error: 'Message cannot be empty' }, { status: 400 });
  }

  const db = await getDb();
  const memCheck = await db.execute({
    sql: 'SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?',
    args: [chatId, user.id],
  });
  if (memCheck.rows.length === 0) {
    return NextResponse.json({ error: 'Not a member of this chat' }, { status: 403 });
  }

  const messageId = crypto.randomUUID();
  const now = Date.now();

  await db.execute({
    sql: `
      INSERT INTO messages (id, chat_id, sender_id, content, reply_to_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `,
    args: [messageId, chatId, user.id, content, replyToId, now],
  });

  await db.execute({
    sql: 'UPDATE chats SET updated_at = ? WHERE id = ?',
    args: [now, chatId],
  });

  const membersRes = await db.execute({
    sql: 'SELECT user_id FROM chat_members WHERE chat_id = ?',
    args: [chatId],
  });
  const members = membersRes.rows as unknown as { user_id: string }[];

  for (const m of members) {
    await db.execute({
      sql: `
        INSERT INTO message_receipts (message_id, user_id, status, updated_at)
        VALUES (?, ?, ?, ?)
      `,
      args: [messageId, m.user_id, m.user_id === user.id ? 'read' : 'delivered', now],
    });
  }

  const message = await getMessageById(messageId, user.id);
  if (message) {
    await triggerRealtime(`chat-${chatId}`, 'message:new', message);
    await triggerRealtime(
      members.map((m) => `user-${m.user_id}`),
      'chat:updated',
      { chatId }
    );
  }

  return NextResponse.json({ message });
}
