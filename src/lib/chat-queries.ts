import crypto from 'node:crypto';
import { getDb, pickAvatarColor } from './db';
import { isValidPhone, normalizePhone } from './auth';
import type {
  ChatMember,
  ChatSummary,
  Message,
  ReactionItem,
  ReceiptStatus,
  ReplyPreview,
  User,
} from './types';

async function computeMessageStatus(
  messageId: string,
  senderId: string,
  viewerId: string
): Promise<ReceiptStatus> {
  const db = await getDb();
  if (senderId !== viewerId) {
    const res = await db.execute({
      sql: 'SELECT status FROM message_receipts WHERE message_id = ? AND user_id = ?',
      args: [messageId, viewerId],
    });
    const row = res.rows[0] as unknown as { status: ReceiptStatus } | undefined;
    return row?.status ?? 'sent';
  }

  const res = await db.execute({
    sql: 'SELECT status FROM message_receipts WHERE message_id = ? AND user_id != ?',
    args: [messageId, senderId],
  });
  const rows = res.rows as unknown as { status: ReceiptStatus }[];

  if (rows.length === 0) return 'read';
  if (rows.every((r) => r.status === 'read')) return 'read';
  if (rows.some((r) => r.status === 'delivered' || r.status === 'read')) return 'delivered';
  return 'sent';
}

export async function getMessageById(
  messageId: string,
  viewerId: string
): Promise<Message | null> {
  const db = await getDb();
  const res = await db.execute({
    sql: `
      SELECT
        m.id, m.chat_id, m.sender_id, m.content, m.reply_to_id,
        m.edited_at, m.deleted_at, m.created_at,
        u.name AS sender_name, u.phone AS sender_phone, u.avatar_color AS sender_color
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.id = ?
    `,
    args: [messageId],
  });

  const row = res.rows[0] as unknown as
    | {
        id: string;
        chat_id: string;
        sender_id: string;
        content: string;
        reply_to_id: string | null;
        edited_at: number | null;
        deleted_at: number | null;
        created_at: number;
        sender_name: string;
        sender_phone: string;
        sender_color: string;
      }
    | undefined;

  if (!row) return null;

  let replyTo: ReplyPreview | null = null;
  if (row.reply_to_id) {
    const repRes = await db.execute({
      sql: `
        SELECT m.id, m.sender_id, m.content, m.deleted_at, u.name AS sender_name, u.phone AS sender_phone
        FROM messages m
        JOIN users u ON u.id = m.sender_id
        WHERE m.id = ?
      `,
      args: [row.reply_to_id],
    });
    const rep = repRes.rows[0] as unknown as
      | {
          id: string;
          sender_id: string;
          content: string;
          deleted_at: number | null;
          sender_name: string;
          sender_phone: string;
        }
      | undefined;

    if (rep) {
      replyTo = {
        id: rep.id,
        sender_id: rep.sender_id,
        sender_name: rep.sender_name || rep.sender_phone,
        content: rep.deleted_at ? 'This message was deleted' : rep.content,
        deleted_at: rep.deleted_at ? Number(rep.deleted_at) : null,
      };
    }
  }

  const reactRes = await db.execute({
    sql: `
      SELECT r.emoji, r.user_id, u.name AS user_name
      FROM message_reactions r
      JOIN users u ON u.id = r.user_id
      WHERE r.message_id = ?
      ORDER BY r.created_at ASC
    `,
    args: [row.id],
  });
  const reactions = reactRes.rows.map((r) => ({ ...r })) as unknown as ReactionItem[];

  return {
    id: row.id,
    chat_id: row.chat_id,
    sender_id: row.sender_id,
    sender_name: row.sender_name || row.sender_phone,
    sender_phone: row.sender_phone,
    sender_color: row.sender_color,
    content: row.deleted_at ? 'This message was deleted' : row.content,
    reply_to_id: row.reply_to_id,
    reply_to: replyTo,
    edited_at: row.edited_at ? Number(row.edited_at) : null,
    deleted_at: row.deleted_at ? Number(row.deleted_at) : null,
    created_at: Number(row.created_at),
    status: await computeMessageStatus(row.id, row.sender_id, viewerId),
    reactions,
  };
}

export async function getChatMessages(
  chatId: string,
  viewerId: string,
  limit = 150
): Promise<Message[]> {
  const db = await getDb();
  const memRes = await db.execute({
    sql: 'SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?',
    args: [chatId, viewerId],
  });
  if (memRes.rows.length === 0) return [];

  const rowsRes = await db.execute({
    sql: `
      SELECT id
      FROM messages
      WHERE chat_id = ?
      ORDER BY created_at DESC
      LIMIT ?
    `,
    args: [chatId, limit],
  });

  const ordered = [...rowsRes.rows].reverse() as unknown as { id: string }[];
  const result: Message[] = [];
  for (const r of ordered) {
    const msg = await getMessageById(r.id, viewerId);
    if (msg) result.push(msg);
  }
  return result;
}

export async function getChatMembers(chatId: string): Promise<ChatMember[]> {
  const db = await getDb();
  const res = await db.execute({
    sql: `
      SELECT u.id, u.phone, u.name, u.about, u.avatar_color, u.is_online, u.last_seen, cm.role
      FROM chat_members cm
      JOIN users u ON u.id = cm.user_id
      WHERE cm.chat_id = ?
      ORDER BY cm.role ASC, u.name ASC
    `,
    args: [chatId],
  });
  return res.rows.map((r) => ({ ...r })) as unknown as ChatMember[];
}

export async function getChatSummaryForUser(
  chatId: string,
  userId: string
): Promise<ChatSummary | null> {
  const db = await getDb();
  const chatRes = await db.execute({
    sql: `
      SELECT c.id, c.type, c.name, c.description, c.updated_at, cm.pinned, cm.muted, cm.archived
      FROM chats c
      JOIN chat_members cm ON cm.chat_id = c.id
      WHERE c.id = ? AND cm.user_id = ?
    `,
    args: [chatId, userId],
  });

  const chat = chatRes.rows[0] as unknown as
    | {
        id: string;
        type: 'direct' | 'group';
        name: string | null;
        description: string | null;
        updated_at: number;
        pinned: number;
        muted: number;
        archived: number;
      }
    | undefined;

  if (!chat) return null;

  const members = await getChatMembers(chat.id);
  const peer =
    chat.type === 'direct'
      ? members.find((m) => m.id !== userId) ?? members[0] ?? null
      : null;

  const lastMsgRes = await db.execute({
    sql: `
      SELECT m.id, m.content, m.sender_id, m.created_at, m.deleted_at, u.name AS sender_name, u.phone AS sender_phone
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.chat_id = ?
      ORDER BY m.created_at DESC
      LIMIT 1
    `,
    args: [chat.id],
  });

  const lastMsgRow = lastMsgRes.rows[0] as unknown as
    | {
        id: string;
        content: string;
        sender_id: string;
        created_at: number;
        deleted_at: number | null;
        sender_name: string;
        sender_phone: string;
      }
    | undefined;

  const unreadRes = await db.execute({
    sql: `
      SELECT COUNT(*) as cnt
      FROM messages m
      JOIN message_receipts mr ON mr.message_id = m.id
      WHERE m.chat_id = ?
        AND m.sender_id != ?
        AND mr.user_id = ?
        AND mr.status != 'read'
    `,
    args: [chat.id, userId, userId],
  });
  const unreadRow = unreadRes.rows[0] as unknown as { cnt: number };

  return {
    id: chat.id,
    type: chat.type,
    name:
      chat.type === 'group'
        ? chat.name || 'Untitled Group'
        : peer?.name || peer?.phone || 'Unknown',
    description: chat.description,
    avatar_color:
      chat.type === 'group' ? pickAvatarColor(chat.id) : peer?.avatar_color ?? '#64748b',
    is_online: chat.type === 'direct' ? Boolean(peer?.is_online) : false,
    last_seen: chat.type === 'direct' && peer?.last_seen ? Number(peer.last_seen) : null,
    peer_id: peer?.id ?? null,
    peer_phone: peer?.phone ?? null,
    peer_about: peer?.about ?? null,
    members,
    last_message: lastMsgRow
      ? {
          id: lastMsgRow.id,
          content: lastMsgRow.deleted_at ? 'This message was deleted' : lastMsgRow.content,
          sender_id: lastMsgRow.sender_id,
          sender_name: lastMsgRow.sender_name || lastMsgRow.sender_phone,
          created_at: Number(lastMsgRow.created_at),
          deleted_at: lastMsgRow.deleted_at ? Number(lastMsgRow.deleted_at) : null,
          status: await computeMessageStatus(lastMsgRow.id, lastMsgRow.sender_id, userId),
        }
      : null,
    unread_count: Number(unreadRow.cnt),
    pinned: Boolean(chat.pinned),
    muted: Boolean(chat.muted),
    archived: Boolean(chat.archived),
    updated_at: Number(chat.updated_at),
  };
}

export async function getUserChats(userId: string): Promise<ChatSummary[]> {
  const db = await getDb();
  const res = await db.execute({
    sql: `
      SELECT c.id
      FROM chats c
      JOIN chat_members cm ON cm.chat_id = c.id
      WHERE cm.user_id = ?
      ORDER BY cm.pinned DESC, c.updated_at DESC
    `,
    args: [userId],
  });

  const result: ChatSummary[] = [];
  for (const r of res.rows as unknown as { id: string }[]) {
    const summary = await getChatSummaryForUser(r.id, userId);
    if (summary) result.push(summary);
  }
  return result;
}

export async function getOrCreateDirectChat(
  currentUserId: string,
  targetInput: { userId?: string; phone?: string }
): Promise<{ chatId: string; memberIds: string[] }> {
  const db = await getDb();
  let targetUser: User | undefined;

  if (targetInput.userId) {
    const res = await db.execute({
      sql: 'SELECT * FROM users WHERE id = ?',
      args: [targetInput.userId],
    });
    targetUser = res.rows[0] as unknown as User | undefined;
  } else if (targetInput.phone) {
    const normalized = normalizePhone(targetInput.phone);
    if (!isValidPhone(normalized)) {
      throw new Error('Please enter a valid phone number.');
    }
    const res = await db.execute({
      sql: 'SELECT * FROM users WHERE phone = ?',
      args: [normalized],
    });
    targetUser = res.rows[0] as unknown as User | undefined;

    if (!targetUser) {
      const id = crypto.randomUUID();
      const now = Date.now();
      await db.execute({
        sql: `
          INSERT INTO users (id, phone, name, about, avatar_color, last_seen, is_online, created_at)
          VALUES (?, ?, ?, 'Hey there! I am using PulseChat.', ?, 0, 0, ?)
        `,
        args: [id, normalized, normalized, pickAvatarColor(normalized), now],
      });
      const createdRes = await db.execute({
        sql: 'SELECT * FROM users WHERE id = ?',
        args: [id],
      });
      targetUser = createdRes.rows[0] as unknown as User;
    }
  }

  if (!targetUser) {
    throw new Error('Contact not found.');
  }
  if (targetUser.id === currentUserId) {
    throw new Error('You cannot start a direct chat with yourself.');
  }

  const existingRes = await db.execute({
    sql: `
      SELECT c.id
      FROM chats c
      JOIN chat_members cm1 ON cm1.chat_id = c.id AND cm1.user_id = ?
      JOIN chat_members cm2 ON cm2.chat_id = c.id AND cm2.user_id = ?
      WHERE c.type = 'direct'
      LIMIT 1
    `,
    args: [currentUserId, targetUser.id],
  });
  const existing = existingRes.rows[0] as unknown as { id: string } | undefined;

  if (existing) {
    return { chatId: existing.id, memberIds: [currentUserId, targetUser.id] };
  }

  const chatId = crypto.randomUUID();
  const now = Date.now();
  await db.execute({
    sql: `
      INSERT INTO chats (id, type, name, description, created_by, created_at, updated_at)
      VALUES (?, 'direct', NULL, NULL, ?, ?, ?)
    `,
    args: [chatId, currentUserId, now, now],
  });

  await db.execute({
    sql: `INSERT INTO chat_members (chat_id, user_id, role, joined_at) VALUES (?, ?, 'member', ?)`,
    args: [chatId, currentUserId, now],
  });
  await db.execute({
    sql: `INSERT INTO chat_members (chat_id, user_id, role, joined_at) VALUES (?, ?, 'member', ?)`,
    args: [chatId, targetUser.id, now],
  });

  return { chatId, memberIds: [currentUserId, targetUser.id] };
}

export async function createGroupChat(
  creatorId: string,
  name: string,
  description: string | null,
  memberIds: string[]
): Promise<{ chatId: string; memberIds: string[] }> {
  const cleanName = name.trim();
  if (!cleanName) {
    throw new Error('Group name is required.');
  }
  const uniqueMembers = Array.from(new Set([creatorId, ...memberIds]));
  if (uniqueMembers.length < 2) {
    throw new Error('Select at least one other contact for the group.');
  }

  const db = await getDb();
  const chatId = crypto.randomUUID();
  const now = Date.now();

  await db.execute({
    sql: `
      INSERT INTO chats (id, type, name, description, created_by, created_at, updated_at)
      VALUES (?, 'group', ?, ?, ?, ?, ?)
    `,
    args: [chatId, cleanName, description?.trim() || null, creatorId, now, now],
  });

  for (const uid of uniqueMembers) {
    await db.execute({
      sql: `INSERT INTO chat_members (chat_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)`,
      args: [chatId, uid, uid === creatorId ? 'admin' : 'member', now],
    });
  }

  return { chatId, memberIds: uniqueMembers };
}

export async function markChatRead(chatId: string, userId: string): Promise<string[]> {
  const db = await getDb();
  const unreadRes = await db.execute({
    sql: `
      SELECT m.id
      FROM messages m
      JOIN message_receipts mr ON mr.message_id = m.id
      WHERE m.chat_id = ?
        AND m.sender_id != ?
        AND mr.user_id = ?
        AND mr.status != 'read'
    `,
    args: [chatId, userId, userId],
  });

  const unreadIds = unreadRes.rows as unknown as { id: string }[];
  if (unreadIds.length === 0) return [];

  const now = Date.now();
  for (const row of unreadIds) {
    await db.execute({
      sql: `
        UPDATE message_receipts
        SET status = 'read', updated_at = ?
        WHERE message_id = ? AND user_id = ?
      `,
      args: [now, row.id, userId],
    });
  }

  return unreadIds.map((r) => r.id);
}
