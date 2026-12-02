import React from 'react';
import ClassCard from './base-components/classCard';

const ClassCardList = ({ rooms }) => {
  if (!rooms || rooms.length === 0) {
    return (
      <div className="bg-[#F4F6F9] rounded-3xl p-8 text-center">
        <p className="text-sm font-medium text-[#526077]">
          No rooms match the current filter in this building.
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
          Classrooms
        </h2>
        <span className="text-xs font-medium text-[#7C8BA1] tabular-nums">
          {rooms.length} {rooms.length === 1 ? 'room' : 'rooms'}
        </span>
      </div>

      <div className="bg-[#F4F6F9] rounded-3xl p-3 sm:p-4 space-y-2.5">
        {rooms.map((room) => (
          <ClassCard
            key={room.id || room.roomNumber}
            roomNumber={room.roomNumber}
            capacity={room.capacity}
            status={room.status}
            timeInfo={room.timeInfo}
            image={room.image}
          />
        ))}
      </div>
    </section>
  );
};

export default ClassCardList;
