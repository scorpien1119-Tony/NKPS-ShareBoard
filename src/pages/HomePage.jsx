import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, LogOut, Plus, ShieldCheck, Sparkles } from 'lucide-react';
import { BoardCard } from '../components/BoardCard.jsx';
import { BoardFormModal } from '../components/BoardFormModal.jsx';
import { LogoBadge } from '../components/LogoBadge.jsx';
import { QrShareModal } from '../components/QrShareModal.jsx';
import { api, subscribeEvents } from '../lib/api.js';

export function HomePage({
  isAdmin,
  onOpenAdminLogin,
  onLogoutAdmin,
  onOpenBoard,
  notify,
}) {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [qrBoard, setQrBoard] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingBoard, setEditingBoard] = useState(null);

  const loadBoards = useCallback(async () => {
    try {
      const data = await api.listBoards();
      setBoards(data.boards || []);
    } catch (err) {
      notify(err.message || '讀取看板清單失敗', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadBoards();
    const unsub = subscribeEvents('/api/events', () => loadBoards());
    return unsub;
  }, [loadBoards]);

  function handleCreateClick() {
    if (!isAdmin) {
      onOpenAdminLogin();
      return;
    }
    setEditingBoard(null);
    setFormOpen(true);
  }

  async function handleSaveBoard(payload) {
    if (editingBoard) {
      await api.updateBoard(editingBoard.id, payload);
      notify('看板設定已更新 ✨');
    } else {
      const data = await api.createBoard(payload);
      notify(`已建立看板「${data.board.title}」🎉`);
    }
    await loadBoards();
  }

  async function handleDeleteBoard(board) {
    if (!window.confirm(`確定要刪除「${board.title}」嗎？裡面的所有貼文與圖片也會一併移除。`)) {
      return;
    }
    try {
      await api.deleteBoard(board.id);
      notify('已刪除看板');
      await loadBoards();
    } catch (err) {
      notify(err.message || '刪除失敗', 'error');
    }
  }

  return (
    <div className="min-h-screen pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b-2 border-[#efe5d6]/80 bg-cream/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <LogoBadge onClick={() => loadBoards()} />

          <div className="flex items-center gap-2">
            {isAdmin ? (
              <>
                <span className="hidden items-center gap-1 rounded-full bg-lavender px-3 py-1.5 text-xs font-bold text-ink sm:inline-flex">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  老師管理中
                </span>
                <button
                  type="button"
                  onClick={onLogoutAdmin}
                  className="inline-flex items-center gap-1 rounded-xl border-2 border-[#efe5d6] bg-white px-3 py-1.5 text-xs font-bold text-ink-soft hover:bg-peach/60 hover:text-ink"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  登出
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#efe5d6] bg-white px-3 py-1.5 text-xs font-bold text-ink-soft transition hover:bg-lavender/70 hover:text-ink"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                老師管理
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        {/* Hero strip */}
        <section
          className="note-card mb-8 flex flex-col items-start justify-between gap-5 p-6 pt-7 sm:flex-row sm:items-center sm:p-7"
          style={{ '--tape-rot': '-1.2deg' }}
        >
          <div className="washi-tape washi-butter" aria-hidden="true" />

          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-butter px-3 py-1 text-xs font-bold text-ink">
              <Sparkles className="h-3.5 w-3.5 text-banana-deep" />
              掃碼即用・免登入互動牆
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold text-ink sm:text-3xl">
              把課堂靈感貼滿這本粉彩手帳！
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              每個主題看板都有獨立網址與專屬 QR Code。學生掃碼即可上傳照片、分享想法、按讚與留言，投影幕畫面即時同步更新。
            </p>
          </div>

          <button
            type="button"
            onClick={handleCreateClick}
            className="btn-sticker inline-flex shrink-0 items-center gap-2 rounded-2xl border-2 border-[#e8b828] bg-banana px-5 py-3 text-sm font-bold text-ink"
          >
            <Plus className="h-4 w-4 stroke-[3]" />
            {isAdmin ? '建立新主題看板' : '老師建立看板'}
          </button>
        </section>

        {/* Boards grid */}
        <section>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink">
              所有主題看板（{boards.length}）
            </h2>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-ink-soft">
              <Loader2 className="h-8 w-8 animate-spin text-banana-deep" />
              <p className="mt-3 text-sm font-medium">正在整理手帳看板…</p>
            </div>
          ) : boards.length === 0 ? (
            <div className="note-card mx-auto flex max-w-md flex-col items-center p-8 text-center">
              <img
                src="/assets/empty-board.png"
                alt="尚未建立看板"
                className="h-44 w-44 object-contain"
              />
              <h3 className="mt-2 font-display text-lg font-bold text-ink">
                目前還沒有主題看板
              </h3>
              <p className="mt-1 text-xs text-ink-soft">
                切換到老師管理模式，建立第一塊 NKPS ShareBoard 吧！
              </p>
              <button
                type="button"
                onClick={handleCreateClick}
                className="btn-sticker mt-4 inline-flex items-center gap-1.5 rounded-xl border-2 border-[#e8b828] bg-banana px-5 py-2 text-sm font-bold text-ink"
              >
                <Plus className="h-4 w-4" />
                建立第一個看板
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {boards.map((board, index) => (
                <BoardCard
                  key={board.id}
                  board={board}
                  index={index}
                  isAdmin={isAdmin}
                  onOpen={onOpenBoard}
                  onQr={setQrBoard}
                  onEdit={(b) => {
                    setEditingBoard(b);
                    setFormOpen(true);
                  }}
                  onDelete={handleDeleteBoard}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <QrShareModal board={qrBoard} onClose={() => setQrBoard(null)} />
      <BoardFormModal
        open={formOpen}
        initialBoard={editingBoard}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSaveBoard}
      />
    </div>
  );
}
