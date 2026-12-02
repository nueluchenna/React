import React, { useState, useMemo } from 'react';
import BlockCardList from '../components/blockCardList';
import ClassCardList from '../components/classCardList';
import BuildingHeader from '../components/buildingHeader';
import Header from '../components/header.jsx';
import { BuiltByTGB } from '../components/BuiltByTGB.jsx';

const STRICT_ROOM_REGEX = /^[ABCDEIJKL]\d{3,}$/;

const isValidRoom = (room) => {
  if (!room || !room.roomNumber) return false;

  const value = room.roomNumber.trim().toUpperCase();

  // VIP exception for 'K' building
  if (value.startsWith('K')) {
    if (value.includes('K106/107') || value.includes('K210')) {
      return true;
    }
    return false;
  }

  // Strict rule for every other building (e.g., "A112")
  return STRICT_ROOM_REGEX.test(value);
};

const HomePage = ({ rooms = [], fetchError = false }) => {
  const [selectedBuilding, setSelectedBuilding] = useState(null);
  const [onlyAvailableBuildings, setOnlyAvailableBuildings] = useState(false);
  const [roomFilter, setRoomFilter] = useState('all');

  const validRooms = useMemo(() => rooms.filter(isValidRoom), [rooms]);

  const totalFreeRooms = useMemo(
    () => validRooms.filter((room) => room.status === 'free').length,
    [validRooms]
  );

  // Generate building cards and count free rooms
  const availableBuildings = useMemo(() => {
    const uniqueBuildings = [
      ...new Set(
        validRooms.map((room) => room.roomNumber.trim().charAt(0).toUpperCase())
      ),
    ].sort();

    return uniqueBuildings.map((buildingLetter) => {
      const roomsInBuilding = validRooms.filter(
        (room) =>
          room.roomNumber.trim().charAt(0).toUpperCase() === buildingLetter
      );

      const freeCount = roomsInBuilding.filter(
        (room) => room.status === 'free'
      ).length;

      return {
        name: buildingLetter,
        roomsFree: freeCount,
        totalRooms: roomsInBuilding.length,
      };
    });
  }, [validRooms]);

  const displayedBuildings = useMemo(() => {
    if (!onlyAvailableBuildings) return availableBuildings;
    return availableBuildings.filter((b) => b.roomsFree > 0);
  }, [availableBuildings, onlyAvailableBuildings]);

  // Filter rooms for the selected building
  const roomsForSelectedBuilding = useMemo(() => {
    if (!selectedBuilding) return [];

    return validRooms.filter(
      (room) =>
        room.roomNumber.trim().charAt(0).toUpperCase() ===
        selectedBuilding.name.toUpperCase()
    );
  }, [validRooms, selectedBuilding]);

  const filteredBuildingRooms = useMemo(() => {
    if (roomFilter === 'free') {
      return roomsForSelectedBuilding.filter((r) => r.status === 'free');
    }
    return roomsForSelectedBuilding;
  }, [roomsForSelectedBuilding, roomFilter]);

  const selectedBuildingFreeCount = useMemo(
    () => roomsForSelectedBuilding.filter((r) => r.status === 'free').length,
    [roomsForSelectedBuilding]
  );

  const handleSelectBuilding = (building) => {
    setSelectedBuilding(building);
    setRoomFilter('all');
  };

  const handleBackToBuildings = () => {
    setSelectedBuilding(null);
    setRoomFilter('all');
  };

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      <Header
        totalFreeRooms={totalFreeRooms}
        isOffline={fetchError}
        hasSelectedBuilding={Boolean(selectedBuilding)}
        onResetBuilding={handleBackToBuildings}
      />

      <main className="max-w-4xl w-full mx-auto px-5 sm:px-8 pt-6 sm:pt-10 pb-16 space-y-8 flex-1">
        {!selectedBuilding ? (
          <>
            {/* Editorial Hero + Pill Action Rail */}
            <section className="space-y-5">
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-[#526077]">
                  THD Campus · Real-time Availability
                </p>
                <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[#0B1221] tracking-tight">
                  Find a room
                </h1>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setOnlyAvailableBuildings(false)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer ${
                    !onlyAvailableBuildings
                      ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                      : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
                  }`}
                >
                  <span>All Buildings</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs tabular-nums ${
                      !onlyAvailableBuildings
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-[#526077]'
                    }`}
                  >
                    {availableBuildings.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setOnlyAvailableBuildings(true)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer ${
                    onlyAvailableBuildings
                      ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                      : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full ${
                      onlyAvailableBuildings ? 'bg-white' : 'bg-[#0D9488]'
                    }`}
                  />
                  <span>With Free Rooms</span>
                </button>
              </div>
            </section>

            {fetchError ? (
              <div className="bg-[#FEE2E2] text-[#BE123C] rounded-3xl p-6 text-sm font-medium">
                Unable to reach the live campus schedule right now. Please try
                refreshing in a moment.
              </div>
            ) : (
              <BlockCardList
                buildings={displayedBuildings}
                onBuildingSelect={handleSelectBuilding}
              />
            )}
          </>
        ) : (
          <>
            <BuildingHeader
              title={`${selectedBuilding.name} Building`}
              onBack={handleBackToBuildings}
              totalCount={roomsForSelectedBuilding.length}
              freeCount={selectedBuildingFreeCount}
              roomFilter={roomFilter}
              onRoomFilterChange={setRoomFilter}
            />
            <ClassCardList rooms={filteredBuildingRooms} />
          </>
        )}
      </main>

      <BuiltByTGB />
    </div>
  );
};

export default HomePage;
