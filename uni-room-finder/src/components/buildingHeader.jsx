import React from 'react';

const ArrowLeftIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </svg>
);

const BuildingHeader = ({
  title,
  onBack,
  totalCount = 0,
  freeCount = 0,
  roomFilter = 'all',
  onRoomFilterChange,
}) => {
  return (
    <section className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] font-semibold text-sm transition cursor-pointer"
      >
        <ArrowLeftIcon />
        <span>All Buildings</span>
      </button>

      <div className="space-y-1.5">
        <p className="text-sm font-medium text-[#526077]">
          Campus Building · Live Schedule
        </p>
        <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[#0B1221] tracking-tight">
          {title}
        </h1>
      </div>

      {/* Pill Filter Rail */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <button
          type="button"
          onClick={() => onRoomFilterChange('all')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer tabular-nums ${
            roomFilter === 'all'
              ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
              : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
          }`}
        >
          <span>All Rooms</span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs tabular-nums ${
              roomFilter === 'all'
                ? 'bg-white/20 text-white'
                : 'bg-white text-[#526077]'
            }`}
          >
            {totalCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onRoomFilterChange('free')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer tabular-nums ${
            roomFilter === 'free'
              ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
              : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full ${
              roomFilter === 'free' ? 'bg-white' : 'bg-[#0D9488]'
            }`}
          />
          <span>Free Now</span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs tabular-nums ${
              roomFilter === 'free'
                ? 'bg-white/20 text-white'
                : 'bg-[#F0FDFA] text-[#0F766E]'
            }`}
          >
            {freeCount}
          </span>
        </button>
      </div>
    </section>
  );
};

export default BuildingHeader;
