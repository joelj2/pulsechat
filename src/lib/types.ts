export interface User {
  id: string;
  phone: string;
  name: string;
  about: string;
  avatar_color: string;
  last_seen: number;
  is_online: number;
  created_at: number;
}

export type ReceiptStatus = 'sent' | 'delivered' | 'read';

export interface ReactionItem {
  emoji: string;
  user_id: string;
  user_name?: string;
}

export interface ReplyPreview {
  id: string;
  sender_id: string;
  sender_name: string;
  content: string;
  deleted_at: number | null;
}

export interface Message {
  id: string;
  chat_id: string;
  sender_id: string;
  sender_name: string;
  sender_phone: string;
  sender_color: string;
  content: string;
  reply_to_id: string | null;
  reply_to: ReplyPreview | null;
  edited_at: number | null;
  deleted_at: number | null;
  created_at: number;
  status: ReceiptStatus;
  reactions: ReactionItem[];
}

export interface ChatMember {
  id: string;
  phone: string;
  name: string;
  about: string;
  avatar_color: string;
  is_online: number;
  last_seen: number;
  role: 'admin' | 'member';
}

export interface ChatSummary {
  id: string;
  type: 'direct' | 'group';
  name: string;
  description: string | null;
  avatar_color: string;
  is_online: boolean;
  last_seen: number | null;
  peer_id: string | null;
  peer_phone: string | null;
  peer_about: string | null;
  members: ChatMember[];
  last_message: {
    id: string;
    content: string;
    sender_id: string;
    sender_name: string;
    created_at: number;
    deleted_at: number | null;
    status: ReceiptStatus;
  } | null;
  unread_count: number;
  pinned: boolean;
  muted: boolean;
  archived: boolean;
  updated_at: number;
}
