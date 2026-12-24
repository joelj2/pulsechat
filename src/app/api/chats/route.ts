import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { getUserChats } from '@/lib/chat-queries';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const chats = await getUserChats(user.id);
  return NextResponse.json({ chats });
}
