import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { markChatRead } from '@/lib/chat-queries';
import { triggerRealtime } from '@/lib/pusher-server';

export async function POST(
  _req: Request,
  context: { params: Promise<{ chatId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { chatId } = await context.params;
  const updatedIds = await markChatRead(chatId, user.id);

  if (updatedIds.length > 0) {
    await triggerRealtime(`chat-${chatId}`, 'receipt:update', {
      chatId,
      messageIds: updatedIds,
      status: 'read',
      userId: user.id,
    });
    await triggerRealtime(`user-${user.id}`, 'chat:updated', { chatId });
  }

  return NextResponse.json({ ok: true, updatedIds });
}
