import Pusher from 'pusher';

declare global {
  var __pusherServer: Pusher | null | undefined;
}

export function getPusherServer(): Pusher | null {
  if (globalThis.__pusherServer !== undefined) {
    return globalThis.__pusherServer;
  }

  const appId = process.env.PUSHER_APP_ID?.trim();
  const key = process.env.PUSHER_KEY?.trim() || process.env.NEXT_PUBLIC_PUSHER_KEY?.trim();
  const secret = process.env.PUSHER_SECRET?.trim();
  const cluster =
    process.env.PUSHER_CLUSTER?.trim() || process.env.NEXT_PUBLIC_PUSHER_CLUSTER?.trim();

  if (!appId || !key || !secret || !cluster) {
    globalThis.__pusherServer = null;
    return null;
  }

  globalThis.__pusherServer = new Pusher({
    appId,
    key,
    secret,
    cluster,
    useTLS: true,
  });

  return globalThis.__pusherServer;
}

export async function triggerRealtime(
  channels: string | string[],
  event: string,
  data: unknown
): Promise<void> {
  const pusher = getPusherServer();
  if (!pusher) return;
  try {
    await pusher.trigger(channels, event, data);
  } catch (err) {
    console.error('[Pusher trigger error]', event, err);
  }
}
