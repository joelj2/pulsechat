import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { getDb } from '@/lib/db';
import { getChatSummaryForUser } from '@/lib/chat-queries';
import { triggerRealtime } from '@/lib/pusher-server';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ chatId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { chatId } = await context.params;
  const db = await getDb();
  const memRes = await db.execute({
    sql: 'SELECT role FROM chat_members WHERE chat_id = ? AND user_id = ?',
    args: [chatId, user.id],
  });

  if (memRes.rows.length === 0) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const body = await req.json();

  if (typeof body.pinned === 'boolean') {
    await db.execute({
      sql: 'UPDATE chat_members SET pinned = ? WHERE chat_id = ? AND user_id = ?',
      args: [body.pinned ? 1 : 0, chatId, user.id],
    });
  }
  if (typeof body.muted === 'boolean') {
    await db.execute({
      sql: 'UPDATE chat_members SET muted = ? WHERE chat_id = ? AND user_id = ?',
      args: [body.muted ? 1 : 0, chatId, user.id],
    });
  }
  if (typeof body.archived === 'boolean') {
    await db.execute({
      sql: 'UPDATE chat_members SET archived = ? WHERE chat_id = ? AND user_id = ?',
      args: [body.archived ? 1 : 0, chatId, user.id],
    });
  }

  if (typeof body.name === 'string' && body.name.trim()) {
    await db.execute({
      sql: "UPDATE chats SET name = ? WHERE id = ? AND type = 'group'",
      args: [body.name.trim(), chatId],
    });
    await triggerRealtime(`chat-${chatId}`, 'chat:updated', { chatId });
  }

  if (typeof body.description === 'string') {
    await db.execute({
      sql: "UPDATE chats SET description = ? WHERE id = ? AND type = 'group'",
      args: [body.description.trim() || null, chatId],
    });
    await triggerRealtime(`chat-${chatId}`, 'chat:updated', { chatId });
  }

  const summary = await getChatSummaryForUser(chatId, user.id);
  return NextResponse.json({ chat: summary });
}
