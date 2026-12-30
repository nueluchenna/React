import { Link } from 'react-router-dom';
import { BarChart3, LogOut, SlidersHorizontal, Video } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { isAdminEmail } from '@/lib/constants';
import { ThemeToggle } from '@/components/ThemeToggle';

interface NavbarProps {
  onOpenSettings?: () => void;
}

export function Navbar({ onOpenSettings }: NavbarProps) {
  const { user, profile, signOut } = useAuthStore();

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#F1F5F9]">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="relative w-9 h-9 rounded-xl bg-[#0B1221] flex items-center justify-center transition group-hover:scale-[1.03]">
            <Video className="w-4 h-4 text-white" />
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-white" />
          </div>
          <span className="font-display font-extrabold text-lg tracking-tight text-[#0B1221]">
            thd studyroom
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          {user && (
            <>
              {profile?.display_name && (
                <div className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EBF0F5] text-xs font-semibold text-[#0B1221]">
                  <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
                  <span className="max-w-[140px] truncate">{profile.display_name}</span>
                  {profile.degree_program && (
                    <span className="px-2 py-0.5 rounded-full bg-white text-[#1D4ED8] text-[11px] font-semibold">
                      {profile.degree_program}
                    </span>
                  )}
                </div>
              )}

              {isAdminEmail(user.email) && (
                <Link
                  to="/admin"
                  aria-label="Usage KPIs"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-xs font-semibold text-[#1D4ED8] transition"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">KPIs</span>
                </Link>
              )}

              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label="Profile preferences"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-xs font-semibold text-[#0B1221] transition cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#526077]" />
                  <span className="hidden sm:inline">Profile</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-xs font-semibold text-[#526077] hover:text-[#0B1221] transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
