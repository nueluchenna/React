import axios from 'axios';

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  // Edge Caching: Cache on Vercel CDN for 60s, serve stale for up to 120s while revalidating in background
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');

  try {
    // Determine current time in Germany (Europe/Berlin)
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(new Date());

    const getPart = (type) => parts.find(p => p.type === type)?.value;
    const yyyy = getPart('year');
    const mm = getPart('month');
    const dd = getPart('day');
    const hh = getPart('hour');
    const min = getPart('minute');

    const currentTimeString = `${yyyy}-${mm}-${dd}%20${hh}:${min}`;
    const allRoomsUrl = 'https://thabella.th-deg.de/thabella/opn/room/findRooms';
    const dailyEventsUrl = `https://thabella.th-deg.de/thabella/opn/period/findByDate/${currentTimeString}`;

    const [allRoomsResponse, eventsResponse] = await Promise.all([
      axios.get(allRoomsUrl, { timeout: 8000 }),
      axios.get(dailyEventsUrl, { timeout: 8000 })
    ]);

    const allRooms = allRoomsResponse.data;
    const dailyEvents = eventsResponse.data;
    const currentTimeMs = new Date(`${yyyy}-${mm}-${dd}T${hh}:${min}:00`).getTime();

    const mergedRooms = allRooms.map(room => {
      const roomEvents = dailyEvents.filter(event =>
        event.room_ident && event.room_ident[room.ident]
      );

      roomEvents.sort((a, b) => {
        return new Date(a.startDateTime.replace(' ', 'T')).getTime() - new Date(b.startDateTime.replace(' ', 'T')).getTime();
      });

      let isOccupied = false;
      let timeInfo = "Free for the rest of the day";

      for (let event of roomEvents) {
        const startTimeMs = new Date(event.startDateTime.replace(' ', 'T')).getTime();
        const durationMs = event.duration * 60 * 1000;
        const endTimeMs = startTimeMs + durationMs;

        if (currentTimeMs >= startTimeMs && currentTimeMs < endTimeMs) {
          isOccupied = true;
          const endDate = new Date(endTimeMs);
          const endHH = String(endDate.getHours()).padStart(2, '0');
          const endMM = String(endDate.getMinutes()).padStart(2, '0');
          timeInfo = `Occupied until ${endHH}:${endMM}`;
          break;
        }
      }

      if (!isOccupied) {
        const nextEvent = roomEvents.find(event => {
          return new Date(event.startDateTime.replace(' ', 'T')).getTime() > currentTimeMs;
        });
        if (nextEvent) {
          const nextStartTime = nextEvent.startDateTime.split(' ')[1];
          timeInfo = `Free until ${nextStartTime}`;
        }
      }

      return {
        id: room.id,
        roomNumber: room.name,
        capacity: room.seatsRegular,
        status: isOccupied ? 'occupied' : 'free',
        timeInfo: timeInfo,
        image: null
      };
    });

    res.status(200).json(mergedRooms);
  } catch (error) {
    console.error("Error fetching Thabella API:", error.message);
    res.status(500).json({ error: 'Failed to fetch data from Thabella' });
  }
}
