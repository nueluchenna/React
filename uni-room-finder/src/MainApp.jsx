import React, { useState, useEffect } from 'react';
import HomePage from './pages/homePage.jsx';

const MainApp = () => {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);

  useEffect(() => {
    const fetchRooms = async () => {
      try {
        let response;
        try {
          response = await fetch('/api/rooms');
          if (!response.ok) throw new Error(`API returned status ${response.status}`);
        } catch (apiErr) {
          console.warn('Primary API route failed, falling back to Render:', apiErr);
          response = await fetch('https://uni-room-backend.onrender.com/api/rooms');
        }

        if (!response.ok) throw new Error(`Fallback API returned status ${response.status}`);

        const data = await response.json();
        setRooms(Array.isArray(data) ? data : []);
        setFetchError(false);
      } catch (error) {
        console.error('Failed to fetch rooms:', error);
        setFetchError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchRooms();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-white text-[#0B1221] flex flex-col items-center justify-center gap-5 px-5">
        <div className="relative w-12 h-12 rounded-2xl bg-[#0B1221] flex items-center justify-center text-white animate-pulse">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#2563EB] ring-2 ring-white"
          />
        </div>
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F4F6F9] text-[#526077] text-sm font-medium">
          <span className="w-2 h-2 rounded-full bg-[#2563EB] animate-ping" />
          <span>Loading live campus data...</span>
        </div>
      </div>
    );
  }

  return <HomePage rooms={rooms} fetchError={fetchError} />;
};

export default MainApp;
