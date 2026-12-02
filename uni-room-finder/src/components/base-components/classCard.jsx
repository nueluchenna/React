import React from 'react';

const UsersIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const ClassCard = ({ roomNumber, capacity, status, timeInfo, image }) => {
  const isFree = status === 'free';

  return (
    <div className="w-full bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center gap-4 text-left">
      {/* Left: Image OR Status Icon */}
      <div
        className={`w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center overflow-hidden ${
          isFree
            ? 'bg-[#F0FDFA] text-[#0D9488]'
            : 'bg-[#F4F6F9] text-[#7C8BA1]'
        }`}
      >
        {image ? (
          <img
            src={image}
            alt={roomNumber}
            className="w-full h-full object-cover"
          />
        ) : isFree ? (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        ) : (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        )}
      </div>

      {/* Right: Room Info */}
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-3">
          <h3
            className={`text-base sm:text-lg font-display font-bold leading-none tabular-nums truncate ${
              isFree ? 'text-[#0B1221]' : 'text-[#526077]'
            }`}
          >
            {roomNumber}
          </h3>

          {capacity !== undefined && capacity !== null && capacity !== '' && (
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F4F6F9] text-[#526077] text-xs font-semibold shrink-0 tabular-nums">
              <UsersIcon />
              <span>{capacity}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full shrink-0 ${
              isFree ? 'bg-[#0D9488]' : 'bg-[#BE123C]'
            }`}
          />
          <p
            className={`text-xs font-medium tabular-nums truncate ${
              isFree ? 'text-[#0F766E]' : 'text-[#526077]'
            }`}
          >
            {timeInfo}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ClassCard;
