'use client';

import { Users } from 'lucide-react';
import { getInitials } from '@/lib/format';

interface AvatarProps {
  name: string;
  color: string;
  size?: 'sm' | 'md' | 'lg';
  isOnline?: boolean;
  isGroup?: boolean;
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
};

export function Avatar({ name, color, size = 'md', isOnline, isGroup }: AvatarProps) {
  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`${SIZE_CLASSES[size]} flex items-center justify-center rounded-full font-medium text-white select-none`}
        style={{ backgroundColor: color || '#10b981' }}
      >
        {isGroup ? <Users className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} /> : getInitials(name)}
      </div>
      {isOnline && (
        <span
          className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-950"
          title="Online"
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400 opacity-50" />
        </span>
      )}
    </div>
  );
}
