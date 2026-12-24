'use client';

import { useState } from 'react';
import type { User } from '@/lib/types';
import { AuthScreen } from './AuthScreen';
import { ChatApp } from './ChatApp';

export function AppShell({ initialUser }: { initialUser: User | null }) {
  const [user, setUser] = useState<User | null>(initialUser);

  if (!user) {
    return <AuthScreen onAuthenticated={(u) => setUser(u)} />;
  }

  return <ChatApp initialUser={user} onLogout={() => setUser(null)} />;
}
