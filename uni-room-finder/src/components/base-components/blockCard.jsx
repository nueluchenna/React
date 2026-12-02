import React from 'react';

const BlockCard = ({ name, roomsFree, totalRooms, image, onClick }) => {
  const isAvailable = roomsFree > 0;
  const defaultImage = '/img/a-building.png';
  const displayImage =
    typeof image === 'string' && image.length > 0 ? image : defaultImage;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full bg-white rounded-2xl p-3 shadow-[0_1px_2px_rgba(11,18,33,0.04)] hover:bg-[#FAFBFD] active:scale-[0.99] transition text-left cursor-pointer flex flex-col gap-3"
    >
      {/* Building Photo */}
      <div className="relative w-full h-36 sm:h-40 rounded-xl overflow-hidden bg-[#F4F6F9]">
        <img
          src={displayImage}
          alt={name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>

      {/* Card Metadata */}
      <div className="px-1 pb-0.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-display font-bold text-[#0B1221] tracking-tight truncate">
            {name}
          </h3>
          {typeof totalRooms === 'number' && (
            <p className="text-xs font-medium text-[#7C8BA1] tabular-nums">
              {totalRooms} {totalRooms === 1 ? 'room' : 'rooms'} tracked
            </p>
          )}
        </div>

        {isAvailable ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F0FDFA] text-[#0F766E] text-xs font-semibold shrink-0 tabular-nums">
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rounded-full bg-[#0D9488]"
            />
            {roomsFree} {roomsFree === 1 ? 'Free' : 'Free'}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EBF0F5] text-[#526077] text-xs font-semibold shrink-0">
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rounded-full bg-[#7C8BA1]"
            />
            Full
          </span>
        )}
      </div>
    </button>
  );
};

export default BlockCard;
