import { useState } from 'react';
import { MessageSquare } from 'lucide-react';

type BreakFuel = 'coffee' | 'monster' | 'smoke';

interface BreakVibeBannerProps {
  breakMinutes: number;
  chatOpen: boolean;
  onToggleChat: () => void;
}

function AnimatedCoffeeIcon() {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="w-6 h-6 shrink-0 overflow-visible"
    >
      {/* Rising steam wisps */}
      <path
        d="M10 9.5C9.2 8 10.8 6.8 10 5.2"
        stroke="#0D9488"
        strokeWidth="1.5"
        strokeLinecap="round"
        className="animate-break-steam"
      />
      <path
        d="M14.5 9C13.7 7.4 15.3 6.2 14.5 4.5"
        stroke="#0D9488"
        strokeWidth="1.5"
        strokeLinecap="round"
        className="animate-break-steam-delayed"
      />
      {/* Mug body */}
      <rect
        x="6.5"
        y="11.5"
        width="12.5"
        height="11"
        rx="3"
        fill="#0B1221"
      />
      {/* Coffee surface */}
      <ellipse cx="12.75" cy="13" rx="4.5" ry="1.1" fill="#D97706" />
      {/* Handle */}
      <path
        d="M19 13.8H20.8C22 13.8 22.8 14.7 22.8 15.9C22.8 17.1 22 18 20.8 18H19"
        stroke="#0B1221"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function AnimatedMonsterIcon() {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="w-6 h-6 shrink-0 overflow-visible"
    >
      {/* Fizzy bubbles popping out the top */}
      <circle
        cx="11.5"
        cy="6.5"
        r="1.3"
        fill="#22C55E"
        className="animate-break-fizz"
      />
      <circle
        cx="16"
        cy="5.5"
        r="1"
        fill="#4ADE80"
        className="animate-break-fizz-delayed"
      />
      <g className="animate-break-can">
        {/* Can top rim */}
        <rect x="9" y="8" width="10" height="2" rx="1" fill="#94A3B8" />
        {/* Can body */}
        <rect x="8.2" y="9.5" width="11.6" height="14.5" rx="2.2" fill="#0B1221" />
        {/* Signature triple claw stripes */}
        <path
          d="M11.2 13L11.8 20.5M14 12.2L14 21M16.8 13L16.2 20.5"
          stroke="#4ADE80"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

function AnimatedCigaretteIcon() {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="w-6 h-6 shrink-0 overflow-visible"
    >
      {/* Drifting smoke curls */}
      <path
        d="M22.5 14C22 12 24 10.8 23.2 8.8"
        stroke="#7C8BA1"
        strokeWidth="1.5"
        strokeLinecap="round"
        className="animate-break-smoke"
      />
      <path
        d="M24.2 13.5C24.8 11.6 22.8 10 24.4 7.8"
        stroke="#94A3B8"
        strokeWidth="1.3"
        strokeLinecap="round"
        className="animate-break-smoke-delayed"
      />
      {/* Filter */}
      <rect x="4" y="16" width="6.5" height="4.2" rx="1" fill="#D97706" />
      {/* Paper body */}
      <rect
        x="10.5"
        y="16"
        width="11"
        height="4.2"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="1"
      />
      {/* Ash & glowing ember */}
      <rect x="21.5" y="16" width="2.4" height="4.2" rx="0.8" fill="#EF4444" className="animate-break-ember" />
    </svg>
  );
}

const BREAK_FUELS: {
  id: BreakFuel;
  label: string;
  tagline: string;
  icon: () => React.JSX.Element;
}[] = [
  {
    id: 'coffee',
    label: 'Coffee',
    tagline: 'Refueling with coffee before the next block.',
    icon: AnimatedCoffeeIcon,
  },
  {
    id: 'monster',
    label: 'Monster',
    tagline: 'Cracking a cold Monster — exam mode unlocked.',
    icon: AnimatedMonsterIcon,
  },
  {
    id: 'smoke',
    label: 'Smoke break',
    tagline: 'Quick balcony smoke break — back before the bell.',
    icon: AnimatedCigaretteIcon,
  },
];

export function BreakVibeBanner({
  breakMinutes,
  chatOpen,
  onToggleChat,
}: BreakVibeBannerProps) {
  const [selectedFuel, setSelectedFuel] = useState<BreakFuel | null>(null);
  const activeFuel = BREAK_FUELS.find((f) => f.id === selectedFuel);

  return (
    <div className="bg-[#F0FDFA] border-b border-[#CCFBF1]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs sm:text-sm text-[#0F766E]">
            <strong>{breakMinutes}-minute break</strong> —{' '}
            {activeFuel
              ? activeFuel.tagline
              : 'pick your break fuel or unmute & chat before the next focus block.'}
          </div>

          <div
            role="group"
            aria-label="Break fuel vibe"
            className="inline-flex items-center gap-1.5 flex-wrap"
          >
            {BREAK_FUELS.map((fuel) => {
              const Icon = fuel.icon;
              const isSelected = selectedFuel === fuel.id;
              return (
                <button
                  key={fuel.id}
                  type="button"
                  onClick={() =>
                    setSelectedFuel((prev) => (prev === fuel.id ? null : fuel.id))
                  }
                  className={`inline-flex items-center gap-1.5 pl-2 pr-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#0B1221] text-white shadow-sm'
                      : 'bg-white hover:bg-[#EBF0F5] text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.06)]'
                  }`}
                >
                  <Icon />
                  <span>{fuel.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleChat}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold transition cursor-pointer shrink-0"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          {chatOpen ? 'Hide Break Chat' : 'Open Break Chat'}
        </button>
      </div>
    </div>
  );
}
