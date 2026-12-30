import React from 'react';

export function LogoBadge({ onClick, compact = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-2.5 text-left focus:outline-none"
    >
      <div
        className={`relative shrink-0 overflow-hidden rounded-2xl border-2 border-[#efe5d6] bg-white shadow-pill transition-transform group-hover:-rotate-6 ${
          compact ? 'h-9 w-9' : 'h-11 w-11'
        }`}
      >
        <img
          src="/assets/logo-banana.png"
          alt="NKPS ShareBoard"
          className="h-full w-full object-contain p-0.5"
        />
      </div>
      <div className="leading-tight">
        <div
          className={`font-display font-bold tracking-tight text-ink ${
            compact ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'
          }`}
        >
          NKPS <span className="text-banana-deep">ShareBoard</span>
        </div>
        {!compact && (
          <div className="text-[11px] font-medium text-ink-soft">
            掃碼留言・分享靈感的小手帳牆
          </div>
        )}
      </div>
    </button>
  );
}
