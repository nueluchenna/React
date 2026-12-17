import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { type AuthUser } from '../../services/authService';

interface HeaderProps {
  activeView: 'transcribe' | 'notes' | 'review';
  setActiveView: (view: 'transcribe' | 'notes' | 'review') => void;
  isModelsReady: boolean;
  isTranslatorReady?: boolean;
  isTranscriberReady?: boolean;
  dueCount: number;
  notesCount?: number;
  user?: AuthUser | null;
  isAuthConfigured?: boolean;
  onOpenAuth?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  setActiveView,
  dueCount,
  notesCount = 0,
  user,
  isAuthConfigured,
  onOpenAuth
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const userLabel = user?.email ? user.email.split('@')[0].slice(0, 12) : 'Account';

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#F1F5F9]">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        {/* Manni-style Brand Identity Mark */}
        <button
          type="button"
          onClick={() => setActiveView('transcribe')}
          className="flex items-center gap-2.5 cursor-pointer group"
        >
          <div className="relative w-9 h-9 rounded-xl bg-[#0B1221] flex items-center justify-center transition-transform group-hover:scale-105">
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white" aria-hidden="true">
              <path d="M6 4.5h3v6.8l6.2-6.8h3.7l-6.6 7.1 7 7.9h-3.8l-5.5-6.4-1 1.1v5.3H6v-15Z" />
            </svg>
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-white" />
          </div>
          <span className="font-display font-extrabold text-[#0B1221] text-lg tracking-tight">
            klar
          </span>
        </button>

        {/* Desktop Pill Navigation */}
        <nav className="hidden md:flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveView('transcribe')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm transition cursor-pointer ${
              activeView === 'transcribe'
                ? 'bg-[#EBF0F5] text-[#0B1221] font-semibold'
                : 'text-[#526077] hover:text-[#0B1221] hover:bg-[#F4F6F9] font-medium'
            }`}
          >
            <span>Transcribe</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('notes')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm transition cursor-pointer ${
              activeView === 'notes'
                ? 'bg-[#EBF0F5] text-[#0B1221] font-semibold'
                : 'text-[#526077] hover:text-[#0B1221] hover:bg-[#F4F6F9] font-medium'
            }`}
          >
            <span>Notes</span>
            {notesCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#E2E8F0] text-[#0B1221] text-[10px] font-bold leading-none tabular-nums">
                {notesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveView('review')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm transition cursor-pointer ${
              activeView === 'review'
                ? 'bg-[#EBF0F5] text-[#0B1221] font-semibold'
                : 'text-[#526077] hover:text-[#0B1221] hover:bg-[#F4F6F9] font-medium'
            }`}
          >
            <span>Review</span>
            {dueCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#2563EB] text-white text-[10px] font-bold leading-none tabular-nums">
                {dueCount}
              </span>
            )}
          </button>
        </nav>

        {/* Right Controls: Account Pill + Connection Status Pill */}
        <div className="flex items-center gap-2">
          {isAuthConfigured && onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                user
                  ? 'bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1]'
                  : 'bg-[#EBF0F5] text-[#0B1221] hover:bg-[#E1E8F0]'
              }`}
              title={user ? 'Priority tier (180 mins/day)' : 'Sign in free for 3 hrs/day'}
            >
              <User className="w-3.5 h-3.5" />
              <span>{user ? userLabel : 'Sign in'}</span>
            </button>
          )}

          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${
              isOnline
                ? 'bg-[#EBF0F5] text-[#0B1221]'
                : 'bg-[#FEE2E2] text-[#BE123C]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isOnline ? 'bg-[#0D9488]' : 'bg-[#BE123C]'
              }`}
            />
            <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline'}</span>
          </div>
        </div>
      </div>
    </header>
  );
};
