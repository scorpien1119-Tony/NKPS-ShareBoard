import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AdminAuthModal } from './components/AdminAuthModal.jsx';
import { StudentProfileModal } from './components/StudentProfileModal.jsx';
import { api } from './lib/api.js';
import { getProfile, saveProfile, setAdminToken } from './lib/identity.js';
import { BoardPage } from './pages/BoardPage.jsx';
import { HomePage } from './pages/HomePage.jsx';

function parseBoardIdFromPath(pathname) {
  const m = pathname.match(/^\/b\/([^/]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

export default function App() {
  const [boardId, setBoardId] = useState(() => parseBoardIdFromPath(window.location.pathname));
  const [isAdmin, setIsAdmin] = useState(false);
  const [usingDefaultPin, setUsingDefaultPin] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const [profile, setProfile] = useState(() => getProfile());
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const pendingActionRef = useRef(null);

  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    api
      .checkAdmin()
      .then((res) => {
        setIsAdmin(Boolean(res.isAdmin));
        setUsingDefaultPin(Boolean(res.usingDefaultPin));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    function onPopState() {
      setBoardId(parseBoardIdFromPath(window.location.pathname));
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateHome = useCallback(() => {
    window.history.pushState({}, '', '/');
    setBoardId(null);
  }, []);

  const navigateBoard = useCallback((id) => {
    window.history.pushState({}, '', `/b/${encodeURIComponent(id)}`);
    setBoardId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const ensureProfile = useCallback(
    (cb) => {
      if (profile.authorName) {
        cb(profile);
      } else {
        pendingActionRef.current = cb;
        setProfileModalOpen(true);
      }
    },
    [profile]
  );

  function handleSaveProfile(next) {
    const saved = saveProfile(next);
    setProfile(saved);
    setProfileModalOpen(false);
    notify(`歡迎你，${saved.authorName}！`);
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (pending) pending(saved);
  }

  async function handleAdminLogin(pin) {
    const res = await api.loginAdmin(pin);
    setAdminToken(res.token);
    setIsAdmin(true);
    notify('已進入老師管理模式 🛡️');
  }

  function handleLogoutAdmin() {
    setAdminToken('');
    setIsAdmin(false);
    notify('已登出老師管理模式');
  }

  return (
    <>
      {boardId ? (
        <BoardPage
          boardId={boardId}
          isAdmin={isAdmin}
          profile={profile}
          ensureProfile={ensureProfile}
          onOpenProfileModal={() => {
            pendingActionRef.current = null;
            setProfileModalOpen(true);
          }}
          onOpenAdminLogin={() => setAdminModalOpen(true)}
          onBackHome={navigateHome}
          notify={notify}
        />
      ) : (
        <HomePage
          isAdmin={isAdmin}
          onOpenAdminLogin={() => setAdminModalOpen(true)}
          onLogoutAdmin={handleLogoutAdmin}
          onOpenBoard={navigateBoard}
          notify={notify}
        />
      )}

      <AdminAuthModal
        open={adminModalOpen}
        usingDefaultPin={usingDefaultPin}
        onClose={() => setAdminModalOpen(false)}
        onLogin={handleAdminLogin}
      />

      <StudentProfileModal
        open={profileModalOpen}
        initialProfile={profile}
        onClose={() => {
          pendingActionRef.current = null;
          setProfileModalOpen(false);
        }}
        onSave={handleSaveProfile}
      />

      {toast && (
        <div
          className={`fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full border-2 px-5 py-2.5 text-sm font-bold shadow-note-hover transition ${
            toast.type === 'error'
              ? 'border-peach-deep bg-peach text-red-800'
              : 'border-[#e8b828] bg-white text-ink'
          }`}
        >
          {toast.message}
        </div>
      )}
    </>
  );
}
