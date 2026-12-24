'use client';

import { useEffect, useState } from 'react';
import { Check, Phone, Search, Users, X } from 'lucide-react';
import type { User } from '@/lib/types';
import { Avatar } from './Avatar';

interface ContactUser {
  id: string;
  phone: string;
  name: string;
  about: string;
  avatar_color: string;
  is_online: number;
}

export function NewChatModal({
  onClose,
  onSelectDirect,
}: {
  onClose: () => void;
  onSelectDirect: (payload: { userId?: string; phone?: string }) => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<ContactUser[]>([]);
  const [phoneInput, setPhoneInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`/api/users?q=${encodeURIComponent(query)}`)
      .then((r) => r.json())
      .then((d) => {
        if (active && Array.isArray(d.users)) setUsers(d.users);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [query]);

  async function startByPhone(e: React.FormEvent) {
    e.preventDefault();
    if (!phoneInput.trim()) return;
    setError('');
    setLoading(true);
    try {
      await onSelectDirect({ phone: phoneInput.trim() });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start chat');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
      <div className="animate-pop-in w-full max-w-md rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
          <h3 className="text-sm font-semibold">New Chat</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <form onSubmit={startByPhone} className="flex gap-2">
            <div className="relative flex-1">
              <Phone className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Enter any phone (e.g. +15550199)"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pr-3 pl-8 text-xs outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !phoneInput.trim()}
              className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
            >
              Message
            </button>
          </form>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search contacts..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pr-3 pl-8 text-xs outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950"
            />
          </div>

          <div className="max-h-64 space-y-1 overflow-y-auto">
            {users.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-400">No contacts found</p>
            ) : (
              users.map((u) => (
                <button
                  key={u.id}
                  onClick={async () => {
                    await onSelectDirect({ userId: u.id });
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                >
                  <Avatar
                    name={u.name || u.phone}
                    color={u.avatar_color}
                    size="sm"
                    isOnline={Boolean(u.is_online)}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{u.name || u.phone}</p>
                    <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {u.phone} · {u.about}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function NewGroupModal({
  onClose,
  onCreateGroup,
}: {
  onClose: () => void;
  onCreateGroup: (payload: { name: string; description: string; memberIds: string[] }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [users, setUsers] = useState<ContactUser[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/users')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.users)) setUsers(d.users);
      })
      .catch(() => {});
  }, []);

  function toggleUser(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Enter a group name.');
      return;
    }
    if (selected.size === 0) {
      setError('Select at least one member.');
      return;
    }
    setLoading(true);
    try {
      await onCreateGroup({
        name: name.trim(),
        description: description.trim(),
        memberIds: Array.from(selected),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create group');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
      <form
        onSubmit={handleSubmit}
        className="animate-pop-in w-full max-w-md rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Users className="h-4 w-4 text-emerald-500" />
            New Group
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Group name"
            autoFocus
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950"
          />

          <div className="text-xs font-medium text-zinc-500">
            Select members ({selected.size})
          </div>

          <div className="max-h-52 space-y-1 overflow-y-auto">
            {users.map((u) => {
              const isSelected = selected.has(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => toggleUser(u.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
                    isSelected
                      ? 'bg-emerald-500/10'
                      : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
                  }`}
                >
                  <Avatar name={u.name || u.phone} color={u.avatar_color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{u.name || u.phone}</p>
                    <p className="truncate text-xs text-zinc-500">{u.phone}</p>
                  </div>
                  <div
                    className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-zinc-300 dark:border-zinc-700'
                    }`}
                  >
                    {isSelected && <Check className="h-3 w-3" />}
                  </div>
                </button>
              );
            })}
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
          >
            {loading ? 'Creating...' : 'Create Group'}
          </button>
        </div>
      </form>
    </div>
  );
}

const PROFILE_COLORS = [
  '#10b981',
  '#06b6d4',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#f59e0b',
  '#ef4444',
  '#64748b',
];

export function ProfileModal({
  user,
  onClose,
  onUpdated,
}: {
  user: User;
  onClose: () => void;
  onUpdated: (user: User) => void;
}) {
  const [name, setName] = useState(user.name);
  const [about, setAbout] = useState(user.about);
  const [color, setColor] = useState(user.avatar_color);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), about: about.trim(), avatar_color: color }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        onUpdated(data.user);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
      <form
        onSubmit={handleSave}
        className="animate-pop-in w-full max-w-sm rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
          <h3 className="text-sm font-semibold">Profile</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="flex items-center gap-3">
            <Avatar name={name || user.phone} color={color} size="lg" />
            <div>
              <p className="text-sm font-medium">{name || 'Your Name'}</p>
              <p className="font-mono text-xs text-zinc-500">{user.phone}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {PROFILE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-5 w-5 rounded-full ${
                  color === c ? 'ring-2 ring-zinc-900 ring-offset-2 dark:ring-white dark:ring-offset-zinc-900' : 'opacity-70'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-500">Display Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-500">About</label>
            <input
              type="text"
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-emerald-500 py-2 text-sm font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
