'use client';

import PusherClient from 'pusher-js';

let cachedClient: PusherClient | null = null;

export function isPusherConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_PUSHER_KEY && process.env.NEXT_PUBLIC_PUSHER_CLUSTER
  );
}

export function getPusherClient(): PusherClient | null {
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
  if (!key || !cluster) return null;

  if (!cachedClient) {
    cachedClient = new PusherClient(key, { cluster });
  }
  return cachedClient;
}
