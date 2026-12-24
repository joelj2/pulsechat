import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { triggerRealtime } from '@/lib/pusher-server';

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
  const isTyping = Boolean(body.isTyping);

  await triggerRealtime(`chat-${chatId}`, 'typing:update', {
    chatId,
    userId: user.id,
    userName: user.name || user.phone,
    isTyping,
  });

  return NextResponse.json({ ok: true });
}
