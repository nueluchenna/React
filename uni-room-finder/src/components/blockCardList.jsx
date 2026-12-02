import React from 'react';
import BlockCard from './base-components/blockCard';

const BlockCardList = ({ buildings, onBuildingSelect }) => {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
          Campus Buildings
        </h2>
        <span className="text-xs font-medium text-[#7C8BA1] tabular-nums">
          {buildings.length} {buildings.length === 1 ? 'building' : 'buildings'}
        </span>
      </div>

      {buildings.length === 0 ? (
        <div className="bg-[#F4F6F9] rounded-3xl p-8 text-center">
          <p className="text-sm font-medium text-[#526077]">
            No buildings match the current filter.
          </p>
        </div>
      ) : (
        <div className="bg-[#F4F6F9] rounded-3xl p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {buildings.map((building) => (
            <BlockCard
              key={building.name}
              name={`${building.name} Building`}
              roomsFree={building.roomsFree}
              totalRooms={building.totalRooms}
              image={`/img/${building.name.toLowerCase()}-building.png`}
              onClick={() => onBuildingSelect(building)}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default BlockCardList;
