'use client';

export function PulseLogo({
  size = 'md',
  showText = true,
  forceLightText = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  forceLightText?: boolean;
}) {
  const boxSize =
    size === 'sm' ? 'h-7 w-7 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-9 w-9 rounded-xl';
  const iconSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${boxSize} flex items-center justify-center bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-sm shadow-teal-500/20`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={iconSize}
        >
          <path d="M21 12a8.5 8.5 0 0 1-12.4 7.5L3 21l1.5-5.6A8.5 8.5 0 1 1 21 12Z" />
          <path d="M7.5 12h2l1.5-3 2 6 1.5-3h2" />
        </svg>
      </div>
      {showText && (
        <span
          className={`font-semibold tracking-tight ${
            forceLightText ? 'text-zinc-100' : 'text-zinc-900 dark:text-zinc-100'
          } ${size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base'}`}
        >
          Pulse<span className="text-emerald-400">Chat</span>
        </span>
      )}
    </div>
  );
}
