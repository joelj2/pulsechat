'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getPusherClient } from '@/lib/pusher-client';
import {
  Archive,
  ArrowLeft,
  BellOff,
  Check,
  CheckCheck,
  Copy,
  Info,
  LogOut,
  MessageSquare,
  MessageSquarePlus,
  Moon,
  Pencil,
  Pin,
  Reply,
  Search,
  Send,
  Smile,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { ChatSummary, Message, ReactionItem, ReceiptStatus, User } from '@/lib/types';
import {
  formatChatListTime,
  formatDateDivider,
  formatLastSeen,
  formatTime,
} from '@/lib/format';
import { Avatar } from './Avatar';
import { ChatInfoDrawer } from './ChatInfoDrawer';
import { NewChatModal, NewGroupModal, ProfileModal } from './Modals';
import { PulseLogo } from './PulseLogo';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const COMPOSER_EMOJIS = [
  '😀', '😂', '🥹', '😍', '🤩', '🤔', '👍', '👏', '🙏', '🔥', '❤️', '✨', '🎉', '💯', '☕', '🚀',
];

function StatusTicks({ status }: { status: ReceiptStatus }) {
  if (status === 'sent') {
    return <Check className="h-3.5 w-3.5 text-zinc-400" />;
  }
  if (status === 'delivered') {
    return <CheckCheck className="h-3.5 w-3.5 text-zinc-400" />;
  }
  return <CheckCheck className="h-3.5 w-3.5 text-sky-500" />;
}

export function ChatApp({
  initialUser,
  onLogout,
}: {
  initialUser: User;
  onLogout: () => void;
}) {
  const [user, setUser] = useState<User>(initialUser);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [sidebarSearch, setSidebarSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'unread' | 'groups' | 'archived'>('all');
  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatSearch, setInChatSearch] = useState('');

  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editingMsg, setEditingMsg] = useState<Message | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  const [showNewChat, setShowNewChat] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const [typingByChat, setTypingByChat] = useState<Record<string, Record<string, string>>>({});
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const activeChatIdRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingSentRef = useRef(false);

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  useEffect(() => {
    const saved = localStorage.getItem('pulsechat_theme');
    const prefersDark = saved !== 'light';
    setDarkMode(prefersDark);
    document.documentElement.classList.toggle('dark', prefersDark);
  }, []);

  function toggleDarkMode() {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      localStorage.setItem('pulsechat_theme', next ? 'dark' : 'light');
      return next;
    });
  }

  const fetchChats = useCallback(async () => {
    const res = await fetch('/api/chats');
    if (res.ok) {
      const data = await res.json();
      setChats(data.chats || []);
    }
  }, []);

  const fetchMessages = useCallback(async (chatId: string) => {
    setLoadingMessages(true);
    try {
      const res = await fetch(`/api/chats/${chatId}/messages`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
        fetch(`/api/chats/${chatId}/read`, { method: 'POST' }).catch(() => {});
      }
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    fetchChats();
  }, [fetchChats]);

  // Subscribe to Pusher real-time channels
  const chatIdsKey = useMemo(() => chats.map((c) => c.id).sort().join(','), [chats]);

  useEffect(() => {
    const pusher = getPusherClient();
    if (!pusher) return;

    const userChannel = pusher.subscribe(`user-${user.id}`);
    userChannel.bind('chat:updated', () => {
      fetchChats();
    });
    userChannel.bind('chat:created', () => {
      fetchChats();
    });

    const chatIds = chatIdsKey ? chatIdsKey.split(',') : [];
    const chatChannels = chatIds.map((id) => {
      const ch = pusher.subscribe(`chat-${id}`);

      ch.bind('message:new', (msg: Message) => {
        if (activeChatIdRef.current === msg.chat_id) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
          if (msg.sender_id !== user.id) {
            fetch(`/api/chats/${msg.chat_id}/read`, { method: 'POST' }).catch(() => {});
          }
        }
        fetchChats();
      });

      ch.bind(
        'receipt:update',
        ({
          chatId,
          messageIds,
          status,
        }: {
          chatId: string;
          messageIds: string[];
          status: ReceiptStatus;
        }) => {
          if (activeChatIdRef.current === chatId) {
            const idSet = new Set(messageIds);
            setMessages((prev) =>
              prev.map((m) => (idSet.has(m.id) ? { ...m, status } : m))
            );
          }
          fetchChats();
        }
      );

      ch.bind(
        'typing:update',
        ({
          chatId,
          userId,
          userName,
          isTyping,
        }: {
          chatId: string;
          userId: string;
          userName: string;
          isTyping: boolean;
        }) => {
          if (userId === user.id) return;
          setTypingByChat((prev) => {
            const next = { ...prev };
            const chatTyping = { ...(next[chatId] || {}) };
            if (isTyping) {
              chatTyping[userId] = userName;
            } else {
              delete chatTyping[userId];
            }
            next[chatId] = chatTyping;
            return next;
          });
        }
      );

      ch.bind(
        'message:reaction',
        ({
          chatId,
          messageId,
          reactions,
        }: {
          chatId: string;
          messageId: string;
          reactions: ReactionItem[];
        }) => {
          if (activeChatIdRef.current === chatId) {
            setMessages((prev) =>
              prev.map((m) => (m.id === messageId ? { ...m, reactions } : m))
            );
          }
        }
      );

      ch.bind(
        'message:edited',
        ({
          chatId,
          messageId,
          content,
          editedAt,
        }: {
          chatId: string;
          messageId: string;
          content: string;
          editedAt: number;
        }) => {
          if (activeChatIdRef.current === chatId) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === messageId ? { ...m, content, edited_at: editedAt } : m
              )
            );
          }
          fetchChats();
        }
      );

      ch.bind(
        'message:deleted',
        ({
          chatId,
          messageId,
          deletedAt,
        }: {
          chatId: string;
          messageId: string;
          deletedAt: number;
        }) => {
          if (activeChatIdRef.current === chatId) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === messageId
                  ? { ...m, content: 'This message was deleted', deleted_at: deletedAt }
                  : m
              )
            );
          }
          fetchChats();
        }
      );

      return { id, ch };
    });

    return () => {
      userChannel.unbind_all();
      pusher.unsubscribe(`user-${user.id}`);
      for (const { id, ch } of chatChannels) {
        ch.unbind_all();
        pusher.unsubscribe(`chat-${id}`);
      }
    };
  }, [fetchChats, user.id, chatIdsKey]);

  useEffect(() => {
    if (!activeChatId) return;
    fetchMessages(activeChatId);
    setReplyTo(null);
    setEditingMsg(null);
    setInChatSearch('');
    setInChatSearchOpen(false);
  }, [activeChatId, fetchMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeChatId]);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) ?? null,
    [chats, activeChatId]
  );

  const filteredChats = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    return chats.filter((c) => {
      if (filterTab === 'archived') {
        if (!c.archived) return false;
      } else {
        if (c.archived) return false;
        if (filterTab === 'unread' && c.unread_count === 0) return false;
        if (filterTab === 'groups' && c.type !== 'group') return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.peer_phone && c.peer_phone.toLowerCase().includes(q)) ||
        (c.last_message?.content.toLowerCase().includes(q) ?? false)
      );
    });
  }, [chats, filterTab, sidebarSearch]);

  const visibleMessages = useMemo(() => {
    const q = inChatSearch.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => m.content.toLowerCase().includes(q));
  }, [messages, inChatSearch]);

  function sendTyping(chatId: string, isTyping: boolean) {
    fetch(`/api/chats/${chatId}/typing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isTyping }),
    }).catch(() => {});
  }

  function handleDraftChange(val: string) {
    setDraft(val);
    if (!activeChatId) return;

    if (!isTypingSentRef.current) {
      isTypingSentRef.current = true;
      sendTyping(activeChatId, true);
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      isTypingSentRef.current = false;
      sendTyping(activeChatId, false);
    }, 1500);
  }

  async function handleSend() {
    const text = draft.trim();
    if (!text || !activeChatId) return;

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (isTypingSentRef.current) {
      isTypingSentRef.current = false;
      sendTyping(activeChatId, false);
    }

    if (editingMsg) {
      const targetId = editingMsg.id;
      setEditingMsg(null);
      setDraft('');
      const res = await fetch(`/api/messages/${targetId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) =>
          prev.map((m) =>
            m.id === targetId ? { ...m, content: text, edited_at: data.editedAt } : m
          )
        );
        fetchChats();
      }
      return;
    }

    const replyId = replyTo?.id ?? null;
    setDraft('');
    setReplyTo(null);
    setShowEmojiPicker(false);

    const res = await fetch(`/api/chats/${activeChatId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text, replyToId: replyId }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
        );
      }
      fetchChats();
    }
  }

  async function handleReact(messageId: string, emoji: string) {
    const res = await fetch(`/api/messages/${messageId}/react`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emoji }),
    });
    if (res.ok) {
      const data = await res.json();
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reactions: data.reactions } : m))
      );
    }
  }

  async function handleDeleteMessage(messageId: string) {
    const res = await fetch(`/api/messages/${messageId}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, content: 'This message was deleted', deleted_at: data.deletedAt }
            : m
        )
      );
      fetchChats();
    }
  }

  async function handleStartDirect(payload: { userId?: string; phone?: string }) {
    const res = await fetch('/api/chats/direct', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to start chat');
    await fetchChats();
    if (data.chat?.id) {
      setActiveChatId(data.chat.id);
    }
  }

  async function handleCreateGroup(payload: {
    name: string;
    description: string;
    memberIds: string[];
  }) {
    const res = await fetch('/api/chats/group', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to create group');
    await fetchChats();
    if (data.chat?.id) {
      setActiveChatId(data.chat.id);
    }
  }

  async function handleToggleChatSetting(patch: {
    pinned?: boolean;
    muted?: boolean;
    archived?: boolean;
  }) {
    if (!activeChatId) return;
    const res = await fetch(`/api/chats/${activeChatId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await fetchChats();
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    onLogout();
  }

  function jumpToMessage(id: string) {
    const el = document.getElementById(`msg-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedId(id);
      setTimeout(() => setHighlightedId(null), 1500);
    }
  }

  const activeTypingNames = activeChatId
    ? Object.values(typingByChat[activeChatId] || {})
    : [];

  return (
    <div className="flex h-full w-full overflow-hidden bg-zinc-50 dark:bg-zinc-950">
      {/* Left Sidebar */}
      <aside
        className={`${
          activeChatId ? 'hidden md:flex' : 'flex'
        } h-full w-full flex-col border-r border-zinc-200 bg-white md:w-[350px] lg:w-[380px] dark:border-zinc-800 dark:bg-zinc-900`}
      >
        {/* Top Bar */}
        <div className="flex h-14 items-center justify-between border-b border-zinc-100 px-3.5 dark:border-zinc-800">
          <button
            onClick={() => setShowProfile(true)}
            className="flex min-w-0 items-center gap-2.5 rounded-xl py-1 pr-2 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
            title="Edit profile"
          >
            <Avatar name={user.name || user.phone} color={user.avatar_color} size="sm" isOnline />
            <span className="truncate text-sm font-semibold">{user.name || user.phone}</span>
          </button>

          <div className="flex items-center gap-0.5">
            <button
              onClick={() => setShowNewChat(true)}
              className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              title="New chat"
            >
              <MessageSquarePlus className="h-4 w-4" />
            </button>
            <button
              onClick={() => setShowNewGroup(true)}
              className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              title="New group"
            >
              <Users className="h-4 w-4" />
            </button>
            <button
              onClick={toggleDarkMode}
              className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              title="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              onClick={handleLogout}
              className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-red-500 dark:hover:bg-zinc-800"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="space-y-2.5 border-b border-zinc-100 p-3 dark:border-zinc-800">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              placeholder="Search chats or phone..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pr-8 pl-8 text-xs outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950"
            />
            {sidebarSearch && (
              <button
                onClick={() => setSidebarSearch('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex gap-1">
            {(['all', 'unread', 'groups', 'archived'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilterTab(tab)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize transition ${
                  filterTab === tab
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Chat List */}
        <div className="flex-1 overflow-y-auto p-1.5">
          {filteredChats.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <MessageSquare className="h-8 w-8 text-zinc-300 dark:text-zinc-700" />
              <p className="mt-3 text-xs font-medium text-zinc-500">
                {filterTab === 'archived' ? 'No archived chats' : 'No conversations yet'}
              </p>
              <button
                onClick={() => setShowNewChat(true)}
                className="mt-3 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-600"
              >
                Start a chat
              </button>
            </div>
          ) : (
            filteredChats.map((chat) => {
              const isSelected = chat.id === activeChatId;
              const typingNames = Object.values(typingByChat[chat.id] || {});
              return (
                <button
                  key={chat.id}
                  onClick={() => setActiveChatId(chat.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition ${
                    isSelected
                      ? 'bg-zinc-100 dark:bg-zinc-800/80'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                  }`}
                >
                  <Avatar
                    name={chat.name}
                    color={chat.avatar_color}
                    isGroup={chat.type === 'group'}
                    isOnline={chat.is_online}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{chat.name}</span>
                      <span className="shrink-0 text-[11px] text-zinc-400">
                        {chat.last_message
                          ? formatChatListTime(chat.last_message.created_at)
                          : ''}
                      </span>
                    </div>

                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {typingNames.length > 0 ? (
                          <span className="truncate font-medium text-emerald-500">
                            {chat.type === 'group' ? `${typingNames[0]} typing...` : 'typing...'}
                          </span>
                        ) : chat.last_message ? (
                          <>
                            {chat.last_message.sender_id === user.id &&
                              !chat.last_message.deleted_at && (
                                <StatusTicks status={chat.last_message.status} />
                              )}
                            <span className="truncate">
                              {chat.type === 'group' && chat.last_message.sender_id !== user.id
                                ? `${chat.last_message.sender_name}: `
                                : ''}
                              {chat.last_message.content}
                            </span>
                          </>
                        ) : (
                          <span className="truncate italic text-zinc-400">No messages yet</span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {chat.pinned && <Pin className="h-3 w-3 text-zinc-400" />}
                        {chat.muted && <BellOff className="h-3 w-3 text-zinc-400" />}
                        {chat.unread_count > 0 && (
                          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-semibold text-white">
                            {chat.unread_count}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Chat Pane */}
      <main
        className={`${
          activeChatId ? 'flex' : 'hidden md:flex'
        } h-full flex-1 flex-col bg-zinc-50 dark:bg-zinc-950`}
      >
        {!activeChat ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <PulseLogo size="lg" showText={false} />
            <h2 className="mt-4 text-base font-semibold">PulseChat</h2>
            <p className="mt-1 max-w-xs text-xs text-zinc-500 dark:text-zinc-400">
              Select a conversation or start a new chat.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setShowNewChat(true)}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-600"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                New Chat
              </button>
              <button
                onClick={() => setShowNewGroup(true)}
                className="flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800"
              >
                <Users className="h-3.5 w-3.5" />
                New Group
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <header className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-3.5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  onClick={() => setActiveChatId(null)}
                  className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 md:hidden dark:hover:bg-zinc-800"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setShowInfo((s) => !s)}
                  className="flex min-w-0 items-center gap-2.5 text-left"
                >
                  <Avatar
                    name={activeChat.name}
                    color={activeChat.avatar_color}
                    size="sm"
                    isGroup={activeChat.type === 'group'}
                    isOnline={activeChat.is_online}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{activeChat.name}</p>
                    <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                      {activeTypingNames.length > 0 ? (
                        <span className="font-medium text-emerald-500">
                          {activeChat.type === 'group'
                            ? `${activeTypingNames.join(', ')} typing...`
                            : 'typing...'}
                        </span>
                      ) : activeChat.type === 'group' ? (
                        `${activeChat.members.length} members`
                      ) : activeChat.is_online ? (
                        'online'
                      ) : (
                        formatLastSeen(activeChat.last_seen)
                      )}
                    </p>
                  </div>
                </button>
              </div>

              <div className="flex items-center gap-1">
                {inChatSearchOpen && (
                  <input
                    type="text"
                    value={inChatSearch}
                    onChange={(e) => setInChatSearch(e.target.value)}
                    placeholder="Search messages..."
                    autoFocus
                    className="w-36 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs outline-none focus:border-emerald-500 sm:w-48 dark:border-zinc-800 dark:bg-zinc-950"
                  />
                )}
                <button
                  onClick={() => {
                    setInChatSearchOpen((v) => !v);
                    setInChatSearch('');
                  }}
                  className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                  title="Search in chat"
                >
                  <Search className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setShowInfo((s) => !s)}
                  className={`rounded-lg p-2 transition ${
                    showInfo
                      ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                  }`}
                  title="Chat info"
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6">
              {loadingMessages ? (
                <div className="py-10 text-center text-xs text-zinc-400">Loading messages...</div>
              ) : visibleMessages.length === 0 ? (
                <div className="py-16 text-center text-xs text-zinc-400">
                  {inChatSearch ? 'No matching messages' : 'Say hello to start the conversation.'}
                </div>
              ) : (
                <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
                  {visibleMessages.map((msg, idx) => {
                    const isOwn = msg.sender_id === user.id;
                    const prev = visibleMessages[idx - 1];
                    const showDate =
                      !prev ||
                      new Date(prev.created_at).toDateString() !==
                        new Date(msg.created_at).toDateString();

                    const groupedReactions = msg.reactions.reduce<Record<string, number>>(
                      (acc, r) => {
                        acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                        return acc;
                      },
                      {}
                    );

                    return (
                      <div key={msg.id}>
                        {showDate && (
                          <div className="my-3 flex justify-center">
                            <span className="rounded-full border border-zinc-200 bg-white px-3 py-0.5 text-[11px] font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                              {formatDateDivider(msg.created_at)}
                            </span>
                          </div>
                        )}

                        <div
                          id={`msg-${msg.id}`}
                          className={`animate-msg-in group flex items-end gap-2 ${
                            isOwn ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {/* Hover Actions (Left for own messages) */}
                          {isOwn && !msg.deleted_at && (
                            <div className="hidden items-center gap-0.5 rounded-xl border border-zinc-200 bg-white px-1 py-0.5 shadow-sm group-hover:flex dark:border-zinc-800 dark:bg-zinc-900">
                              {QUICK_REACTIONS.slice(0, 3).map((em) => (
                                <button
                                  key={em}
                                  onClick={() => handleReact(msg.id, em)}
                                  className="rounded-md px-1 py-0.5 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                >
                                  {em}
                                </button>
                              ))}
                              <button
                                onClick={() => setReplyTo(msg)}
                                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                                title="Reply"
                              >
                                <Reply className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  setEditingMsg(msg);
                                  setDraft(msg.content);
                                }}
                                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                                title="Edit"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteMessage(msg.id)}
                                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-500 dark:hover:bg-zinc-800"
                                title="Delete"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}

                          <div
                            className={`relative max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-xs transition sm:max-w-[65%] ${
                              highlightedId === msg.id ? 'ring-2 ring-emerald-500' : ''
                            } ${
                              isOwn
                                ? 'rounded-br-sm bg-emerald-600 text-white dark:bg-emerald-700'
                                : 'rounded-bl-sm border border-zinc-200/80 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                            }`}
                          >
                            {!isOwn && activeChat.type === 'group' && (
                              <p
                                className="mb-0.5 text-[11px] font-semibold"
                                style={{ color: msg.sender_color }}
                              >
                                {msg.sender_name}
                              </p>
                            )}

                            {msg.reply_to && !msg.deleted_at && (
                              <button
                                onClick={() => jumpToMessage(msg.reply_to!.id)}
                                className={`mb-1.5 block w-full rounded-lg border-l-2 px-2.5 py-1 text-left text-xs ${
                                  isOwn
                                    ? 'border-white/60 bg-black/15 text-white/90'
                                    : 'border-emerald-500 bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                                }`}
                              >
                                <p className="font-semibold">{msg.reply_to.sender_name}</p>
                                <p className="truncate opacity-85">{msg.reply_to.content}</p>
                              </button>
                            )}

                            <p
                              className={`whitespace-pre-wrap break-words leading-relaxed ${
                                msg.deleted_at ? 'italic opacity-70' : ''
                              }`}
                            >
                              {msg.content}
                            </p>

                            <div
                              className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                                isOwn ? 'text-white/75' : 'text-zinc-400'
                              }`}
                            >
                              {msg.edited_at && !msg.deleted_at && <span>edited ·</span>}
                              <span>{formatTime(msg.created_at)}</span>
                              {isOwn && !msg.deleted_at && (
                                <span className={isOwn ? '[&_svg]:text-white/85' : ''}>
                                  {msg.status === 'read' ? (
                                    <CheckCheck className="h-3.5 w-3.5 text-sky-200" />
                                  ) : msg.status === 'delivered' ? (
                                    <CheckCheck className="h-3.5 w-3.5 text-white/70" />
                                  ) : (
                                    <Check className="h-3.5 w-3.5 text-white/70" />
                                  )}
                                </span>
                              )}
                            </div>

                            {Object.keys(groupedReactions).length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {Object.entries(groupedReactions).map(([emoji, count]) => (
                                  <button
                                    key={emoji}
                                    onClick={() => handleReact(msg.id, emoji)}
                                    className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] ${
                                      isOwn
                                        ? 'bg-black/20 text-white'
                                        : 'border border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
                                    }`}
                                  >
                                    <span>{emoji}</span>
                                    {count > 1 && <span>{count}</span>}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Hover Actions (Right for incoming messages) */}
                          {!isOwn && !msg.deleted_at && (
                            <div className="hidden items-center gap-0.5 rounded-xl border border-zinc-200 bg-white px-1 py-0.5 shadow-sm group-hover:flex dark:border-zinc-800 dark:bg-zinc-900">
                              {QUICK_REACTIONS.slice(0, 4).map((em) => (
                                <button
                                  key={em}
                                  onClick={() => handleReact(msg.id, em)}
                                  className="rounded-md px-1 py-0.5 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                >
                                  {em}
                                </button>
                              ))}
                              <button
                                onClick={() => setReplyTo(msg)}
                                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                                title="Reply"
                              >
                                <Reply className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => navigator.clipboard.writeText(msg.content)}
                                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                                title="Copy"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {activeTypingNames.length > 0 && (
                    <div className="animate-msg-in flex items-center gap-2 pt-1">
                      <div className="inline-flex items-center gap-1 rounded-2xl rounded-bl-sm border border-zinc-200/80 bg-white px-3.5 py-2.5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
                        <span className="typing-dot-1 h-1.5 w-1.5 rounded-full bg-zinc-400" />
                        <span className="typing-dot-2 h-1.5 w-1.5 rounded-full bg-zinc-400" />
                        <span className="typing-dot-3 h-1.5 w-1.5 rounded-full bg-zinc-400" />
                      </div>
                      <span className="text-[11px] text-zinc-400">
                        {activeTypingNames.join(', ')} typing
                      </span>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Composer */}
            <div className="relative shrink-0 border-t border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
              {showEmojiPicker && (
                <div className="animate-pop-in absolute bottom-16 left-3 z-20 grid grid-cols-8 gap-1 rounded-2xl border border-zinc-200 bg-white p-2 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                  {COMPOSER_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setDraft((d) => d + em)}
                      className="rounded-lg p-1.5 text-base hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {(replyTo || editingMsg) && (
                <div className="animate-pop-in mx-auto mb-2 flex max-w-3xl items-center justify-between rounded-xl border-l-2 border-emerald-500 bg-zinc-50 px-3 py-1.5 text-xs dark:bg-zinc-950">
                  <div className="min-w-0">
                    <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {editingMsg
                        ? 'Editing message'
                        : `Replying to ${replyTo?.sender_name}`}
                    </p>
                    <p className="truncate text-zinc-500">
                      {editingMsg ? editingMsg.content : replyTo?.content}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setReplyTo(null);
                      setEditingMsg(null);
                      if (editingMsg) setDraft('');
                    }}
                    className="rounded-lg p-1 text-zinc-400 hover:text-zinc-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="mx-auto flex max-w-3xl items-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEmojiPicker((v) => !v)}
                  className="rounded-xl p-2.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                  title="Emoji"
                >
                  <Smile className="h-5 w-5" />
                </button>

                <textarea
                  rows={1}
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Type a message..."
                  className="max-h-32 flex-1 resize-none rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950"
                />

                <button
                  type="button"
                  onClick={handleSend}
                  disabled={!draft.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white transition hover:bg-emerald-600 disabled:opacity-40"
                  title="Send"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Info Drawer */}
      {showInfo && activeChat && (
        <ChatInfoDrawer
          chat={activeChat}
          onClose={() => setShowInfo(false)}
          onToggleSetting={handleToggleChatSetting}
        />
      )}

      {/* Modals */}
      {showNewChat && (
        <NewChatModal
          onClose={() => setShowNewChat(false)}
          onSelectDirect={handleStartDirect}
        />
      )}

      {showNewGroup && (
        <NewGroupModal
          onClose={() => setShowNewGroup(false)}
          onCreateGroup={handleCreateGroup}
        />
      )}

      {showProfile && (
        <ProfileModal
          user={user}
          onClose={() => setShowProfile(false)}
          onUpdated={(u) => setUser(u)}
        />
      )}
    </div>
  );
}
