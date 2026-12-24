import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { createGroupChat, getChatSummaryForUser } from '@/lib/chat-queries';
import { triggerRealtime } from '@/lib/pusher-server';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const memberIds = Array.isArray(body.memberIds)
      ? body.memberIds.filter((id: unknown): id is string => typeof id === 'string')
      : [];

    const { chatId, memberIds: allMembers } = await createGroupChat(
      user.id,
      String(body.name || ''),
      typeof body.description === 'string' ? body.description : null,
      memberIds
    );

    const summary = await getChatSummaryForUser(chatId, user.id);
    await triggerRealtime(
      allMembers.map((id) => `user-${id}`),
      'chat:created',
      { chatId }
    );

    return NextResponse.json({ chat: summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create group' },
      { status: 400 }
    );
  }
}
