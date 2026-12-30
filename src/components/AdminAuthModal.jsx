import React, { useState } from 'react';
import { Loader2, ShieldCheck, X } from 'lucide-react';

export function AdminAuthModal({ open, usingDefaultPin, onClose, onLogin }) {
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!pin.trim()) return;
    setLoading(true);
    setError('');
    try {
      await onLogin(pin.trim());
      setPin('');
      onClose();
    } catch (err) {
      setError(err.message || '密碼錯誤');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm">
      <div className="note-card w-full max-w-sm p-6 pt-7" style={{ '--tape-rot': '1deg' }}>
        <div className="washi-tape washi-lavender" aria-hidden="true" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-lavender p-2 text-ink">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="font-display text-lg font-bold text-ink">老師管理模式</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-ink-soft hover:bg-butter/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-ink-soft">
          輸入老師管理密碼後，即可建立／編輯看板、置頂優秀貼文、鎖定留言或協助刪除不適當內容。
        </p>

        {usingDefaultPin && (
          <div className="mt-3 rounded-xl border border-banana-deep/40 bg-butter/60 px-3 py-2 text-[11px] font-medium text-ink">
            目前為預設示範密碼：<code className="font-bold">nkps2026</code>
            （正式部署至 Google Cloud 時請設定環境變數 <code>ADMIN_PIN</code>）
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="請輸入管理密碼"
            autoFocus
            className="w-full rounded-xl border-2 border-[#efe5d6] bg-white px-4 py-2.5 text-sm text-ink focus:border-lavender-deep focus:outline-none focus:ring-2 focus:ring-lavender"
          />

          {error && (
            <div className="rounded-xl bg-peach/80 px-3 py-2 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-sticker flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-lavender-deep bg-lavender py-2.5 text-sm font-bold text-ink disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            登入管理模式
          </button>
        </form>
      </div>
    </div>
  );
}
