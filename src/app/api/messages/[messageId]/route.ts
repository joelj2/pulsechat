import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { getDb } from '@/lib/db';
import { triggerRealtime } from '@/lib/pusher-server';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ messageId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { messageId } = await context.params;
  const body = await req.json();
  const content = String(body.content || '').trim();
  if (!content) {
    return NextResponse.json({ error: 'Content cannot be empty' }, { status: 400 });
  }

  const db = await getDb();
  const msgRes = await db.execute({
    sql: 'SELECT chat_id, sender_id, deleted_at FROM messages WHERE id = ?',
    args: [messageId],
  });
  const msg = msgRes.rows[0] as unknown as
    | { chat_id: string; sender_id: string; deleted_at: number | null }
    | undefined;

  if (!msg || msg.sender_id !== user.id || msg.deleted_at) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const now = Date.now();
  await db.execute({
    sql: 'UPDATE messages SET content = ?, edited_at = ? WHERE id = ?',
    args: [content, now, messageId],
  });

  await triggerRealtime(`chat-${msg.chat_id}`, 'message:edited', {
    chatId: msg.chat_id,
    messageId,
    content,
    editedAt: now,
  });
  await triggerRealtime(`chat-${msg.chat_id}`, 'chat:updated', { chatId: msg.chat_id });

  return NextResponse.json({ ok: true, editedAt: now });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ messageId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { messageId } = await context.params;
  const db = await getDb();
  const msgRes = await db.execute({
    sql: 'SELECT chat_id, sender_id FROM messages WHERE id = ?',
    args: [messageId],
  });
  const msg = msgRes.rows[0] as unknown as
    | { chat_id: string; sender_id: string }
    | undefined;

  if (!msg || msg.sender_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const now = Date.now();
  await db.execute({
    sql: 'UPDATE messages SET deleted_at = ? WHERE id = ?',
    args: [now, messageId],
  });

  await triggerRealtime(`chat-${msg.chat_id}`, 'message:deleted', {
    chatId: msg.chat_id,
    messageId,
    deletedAt: now,
  });
  await triggerRealtime(`chat-${msg.chat_id}`, 'chat:updated', { chatId: msg.chat_id });

  return NextResponse.json({ ok: true, deletedAt: now });
}
