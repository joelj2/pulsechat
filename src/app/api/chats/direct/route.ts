import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { getChatSummaryForUser, getOrCreateDirectChat } from '@/lib/chat-queries';
import { triggerRealtime } from '@/lib/pusher-server';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { chatId, memberIds } = await getOrCreateDirectChat(user.id, {
      userId: typeof body.userId === 'string' ? body.userId : undefined,
      phone: typeof body.phone === 'string' ? body.phone : undefined,
    });

    const summary = await getChatSummaryForUser(chatId, user.id);

    await triggerRealtime(
      memberIds.map((id) => `user-${id}`),
      'chat:created',
      { chatId }
    );

    return NextResponse.json({ chat: summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create chat' },
      { status: 400 }
    );
  }
}
