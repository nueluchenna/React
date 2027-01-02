import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Coffee, Lock, MessageSquare, Send, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { trackEvent } from '@/lib/analytics';
import { useAuthStore } from '@/store/useAuthStore';

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  degreeProgram: string | null;
  text: string;
  sentAt: string;
}

interface BreakChatDrawerProps {
  roomId: string;
  roomSlug?: string;
  isOpen: boolean;
  isBreakPhase: boolean;
  onClose: () => void;
  onUnreadIncrement?: () => void;
}

export function BreakChatDrawer({
  roomId,
  roomSlug,
  isOpen,
  isBreakPhase,
  onClose,
  onUnreadIncrement,
}: BreakChatDrawerProps) {
  const { user, profile } = useAuthStore();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const isOpenRef = useRef(isOpen);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    const channel = supabase.channel(`room-break-chat-${roomId}`, {
      config: {
        broadcast: { self: true },
      },
    });

    channel
      .on('broadcast', { event: 'chat-message' }, ({ payload }) => {
        const msg = payload as ChatMessage;
        if (!msg?.id || !msg?.text) return;
        setMessages((prev) => [...prev.slice(-99), msg]);
        if (!isOpenRef.current) {
          onUnreadIncrement?.();
        }
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [roomId, onUnreadIncrement]);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!isBreakPhase || !user || !channelRef.current) return;

    const text = draft.trim();
    if (!text) return;

    const message: ChatMessage = {
      id: `${user.id}-${Date.now()}`,
      senderId: user.id,
      senderName:
        profile?.display_name || user.email?.split('@')[0] || 'THD Student',
      degreeProgram: profile?.degree_program ?? null,
      text: text.slice(0, 300),
      sentAt: new Date().toISOString(),
    };

    setDraft('');
    await channelRef.current.send({
      type: 'broadcast',
      event: 'chat-message',
      payload: message,
    });
    trackEvent('chat_message_sent', {
      userId: user.id,
      roomSlug: roomSlug ?? null,
    });
  };

  if (!isOpen) return null;

  return (
    <aside
      aria-label="Break Room Chat"
      className="fixed right-4 bottom-24 z-40 w-[calc(100vw-2rem)] sm:w-96 max-h-[65vh] bg-white/95 backdrop-blur-md border border-[#E2E8F0] rounded-3xl shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-[#F1F5F9] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#0D9488]" />
          <span className="font-display font-bold text-sm text-[#0B1221]">
            Break Chat
          </span>
          {isBreakPhase ? (
            <span className="px-2.5 py-0.5 rounded-full bg-[#F0FDFA] text-[#0F766E] text-[10px] font-semibold">
              Open
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F4F6F9] text-[#526077] text-[10px] font-semibold">
              <Lock className="w-2.5 h-2.5" />
              Quiet
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close break chat"
          className="w-7 h-7 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-[200px]">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4 gap-2 text-[#526077]">
            <Coffee className="w-6 h-6 text-[#0D9488]" />
            <p className="text-xs font-semibold text-[#0B1221]">
              {isBreakPhase
                ? 'Take a breather! Say hi or share how your block went.'
                : 'Chat stays quiet during focus blocks and unlocks on break.'}
            </p>
            <p className="text-[11px] text-[#7C8BA1]">
              Messages are ephemeral and never saved to a database.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.senderId === user?.id;
            const timeLabel = new Date(msg.sentAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={msg.id}
                className={`flex flex-col gap-1 ${isOwn ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-1.5 text-[11px] text-[#526077] px-1">
                  <span className="font-semibold text-[#0B1221]">{msg.senderName}</span>
                  {msg.degreeProgram && (
                    <span className="text-[10px] text-[#1D4ED8] font-semibold">
                      {msg.degreeProgram}
                    </span>
                  )}
                  <span className="tabular-nums text-[#7C8BA1]">{timeLabel}</span>
                </div>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                    isOwn
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#F4F6F9] text-[#0B1221]'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSend}
        className="p-3 border-t border-[#F1F5F9] bg-white flex items-center gap-2"
      >
        <input
          type="text"
          value={draft}
          disabled={!isBreakPhase}
          onChange={(e) => setDraft(e.target.value.slice(0, 300))}
          placeholder={
            isBreakPhase
              ? 'Write a quick break message...'
              : 'Chat unlocks during the 10-min break'
          }
          className="flex-1 bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white disabled:opacity-50 rounded-full px-4 py-2 text-xs text-[#0B1221] placeholder:text-[#7C8BA1] focus:outline-none transition"
        />
        <button
          type="submit"
          disabled={!isBreakPhase || !draft.trim()}
          aria-label="Send message"
          className="w-9 h-9 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white flex items-center justify-center transition cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </aside>
  );
}
