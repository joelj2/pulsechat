'use client';

import { Archive, Bell, BellOff, Pin, PinOff, X } from 'lucide-react';
import type { ChatSummary } from '@/lib/types';
import { formatLastSeen } from '@/lib/format';
import { Avatar } from './Avatar';

interface ChatInfoDrawerProps {
  chat: ChatSummary;
  onClose: () => void;
  onToggleSetting: (patch: { pinned?: boolean; muted?: boolean; archived?: boolean }) => void;
}

export function ChatInfoDrawer({ chat, onClose, onToggleSetting }: ChatInfoDrawerProps) {
  return (
    <aside className="animate-slide-in-right flex h-full w-full flex-col border-l border-zinc-200 bg-white md:w-80 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex h-14 items-center justify-between border-b border-zinc-100 px-4 dark:border-zinc-800">
        <span className="text-sm font-semibold">
          {chat.type === 'group' ? 'Group Info' : 'Contact Info'}
        </span>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <div className="flex flex-col items-center text-center">
          <Avatar
            name={chat.name}
            color={chat.avatar_color}
            size="lg"
            isGroup={chat.type === 'group'}
            isOnline={chat.is_online}
          />
          <h3 className="mt-3 text-base font-semibold">{chat.name}</h3>
          {chat.type === 'direct' ? (
            <>
              <p className="mt-0.5 font-mono text-xs text-zinc-500">{chat.peer_phone}</p>
              <p className="mt-1 text-xs text-zinc-500">
                {chat.is_online ? 'online' : formatLastSeen(chat.last_seen)}
              </p>
            </>
          ) : (
            <p className="mt-0.5 text-xs text-zinc-500">
              Group · {chat.members.length} members
            </p>
          )}
        </div>

        {(chat.peer_about || chat.description) && (
          <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              {chat.type === 'group' ? 'Description' : 'About'}
            </p>
            <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-300">
              {chat.type === 'group' ? chat.description : chat.peer_about}
            </p>
          </div>
        )}

        <div className="space-y-1">
          <button
            onClick={() => onToggleSetting({ pinned: !chat.pinned })}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <span className="flex items-center gap-2.5">
              {chat.pinned ? <PinOff className="h-4 w-4 text-zinc-500" /> : <Pin className="h-4 w-4 text-zinc-500" />}
              {chat.pinned ? 'Unpin chat' : 'Pin chat'}
            </span>
          </button>

          <button
            onClick={() => onToggleSetting({ muted: !chat.muted })}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <span className="flex items-center gap-2.5">
              {chat.muted ? <Bell className="h-4 w-4 text-zinc-500" /> : <BellOff className="h-4 w-4 text-zinc-500" />}
              {chat.muted ? 'Unmute notifications' : 'Mute notifications'}
            </span>
          </button>

          <button
            onClick={() => onToggleSetting({ archived: !chat.archived })}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <span className="flex items-center gap-2.5">
              <Archive className="h-4 w-4 text-zinc-500" />
              {chat.archived ? 'Unarchive chat' : 'Archive chat'}
            </span>
          </button>
        </div>

        {chat.type === 'group' && (
          <div>
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Members ({chat.members.length})
            </p>
            <div className="space-y-1.5">
              {chat.members.map((m) => (
                <div key={m.id} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
                  <Avatar
                    name={m.name || m.phone}
                    color={m.avatar_color}
                    size="sm"
                    isOnline={Boolean(m.is_online)}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{m.name || m.phone}</p>
                    <p className="truncate text-[11px] text-zinc-400">{m.phone}</p>
                  </div>
                  {m.role === 'admin' && (
                    <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                      Admin
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
