import { NextRequest, NextResponse } from 'next/server';
import { getDb, saveDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    
    let updated = false;

    // Simulate real-time progress of live games
    db.sportsEvents = db.sportsEvents.map(event => {
      if (event.status === 'live') {
        updated = true;

        // 1. Advance match minute
        let currentMinute = event.minute || 0;
        if (currentMinute < 90) {
          currentMinute += Math.random() > 0.8 ? 1 : 0;
        } else {
          // Finish match sometimes
          if (Math.random() > 0.95) {
            return {
              ...event,
              status: 'finished',
              minute: 90
            };
          }
        }

        // 2. Fluctuate odds slightly
        const deltaHome = (Math.random() - 0.5) * 0.08;
        const deltaDraw = (Math.random() - 0.5) * 0.05;
        const deltaAway = (Math.random() - 0.5) * 0.12;

        const newHomeOdds = Math.max(1.05, Math.round((event.homeOdds + deltaHome) * 100) / 100);
        const newDrawOdds = Math.max(1.05, Math.round((event.drawOdds + deltaDraw) * 100) / 100);
        const newAwayOdds = Math.max(1.05, Math.round((event.awayOdds + deltaAway) * 100) / 100);

        // 3. Randomly score a goal/point
        let score = event.score || '0-0';
        if (event.sport === 'football') {
          if (Math.random() > 0.985) {
            const parts = score.split('-');
            const homeScore = parseInt(parts[0]);
            const awayScore = parseInt(parts[1]);
            if (Math.random() > 0.5) {
              score = `${homeScore + 1}-${awayScore}`;
            } else {
              score = `${homeScore}-${awayScore + 1}`;
            }
          }
        } else if (event.sport === 'basketball') {
          if (Math.random() > 0.4) { // Fast scoring in basketball
            const parts = score.split('-');
            const homeScore = parseInt(parts[0]);
            const awayScore = parseInt(parts[1]);
            const addedPoints = Math.random() > 0.7 ? 3 : 2;
            if (Math.random() > 0.5) {
              score = `${homeScore + addedPoints}-${awayScore}`;
            } else {
              score = `${homeScore}-${awayScore + addedPoints}`;
            }
          }
        } else if (event.sport === 'tennis' || event.sport === 'volleyball') {
          if (Math.random() > 0.95) {
            // Random set updates
            score = score + ' *';
          }
        }

        return {
          ...event,
          minute: currentMinute,
          homeOdds: newHomeOdds,
          drawOdds: newDrawOdds,
          awayOdds: newAwayOdds,
          score
        };
      }
      return event;
    });

    if (updated) {
      saveDb(db);
    }

    return NextResponse.json({
      success: true,
      sportsEvents: db.sportsEvents
    });

  } catch (error) {
    console.error('Fetch sports events error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
