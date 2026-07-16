import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

const DB_FILE_PATH = path.join(process.cwd(), 'assets', '.aistudio', 'db.json');

// Ensure parent directories exist
const dir = path.dirname(DB_FILE_PATH);
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  isVerified: boolean;
  otpCode?: string;
  otpExpires?: string;
  referredBy?: string;
  createdAt: string;
}

export interface Wallet {
  userId: string;
  mainBalance: number;     // KES
  bonusBalance: number;    // KES
  totalDeposits: number;
  totalWithdrawals: number;
  totalWinnings: number;
}

export interface Transaction {
  id: string;
  userId: string;
  type: 'deposit' | 'withdrawal' | 'bonus_credit' | 'bet_placed' | 'bet_won' | 'referral_bonus';
  amount: number;
  walletType: 'main' | 'bonus';
  description: string;
  createdAt: string;
}

export interface BetSelection {
  eventId: string;
  sport: string;
  homeTeam: string;
  awayTeam: string;
  market: '1' | 'X' | '2'; // Home, Draw, Away
  odds: number;
}

export interface Bet {
  id: string;
  userId: string;
  type: 'single' | 'multi';
  selections: BetSelection[];
  amount: number;
  odds: number;
  possibleWin: number;
  status: 'pending' | 'won' | 'lost';
  createdAt: string;
}

export interface SportsEvent {
  id: string;
  sport: string; // football, basketball, tennis, rugby, volleyball, esports
  homeTeam: string;
  awayTeam: string;
  homeOdds: number;
  drawOdds: number;
  awayOdds: number;
  status: 'pre-match' | 'live' | 'finished';
  score?: string; // e.g., "2-1"
  minute?: number; // for live games
  startTime: string;
}

export interface Deposit {
  id: string;
  userId: string;
  phone: string;
  amount: number;
  tillNumber: string;
  status: 'pending' | 'completed' | 'failed';
  createdAt: string;
}

export interface Withdrawal {
  id: string;
  userId: string;
  phone: string;
  amount: number;
  status: 'pending' | 'completed' | 'failed';
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface Referral {
  id: string;
  referrerId: string;
  refereeId: string;
  status: 'pending' | 'completed';
  bonusEarned: number;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId?: string;
  action: string;
  details: string;
  ipAddress?: string;
  createdAt: string;
}

export interface DatabaseSchema {
  users: User[];
  wallets: Wallet[];
  transactions: Transaction[];
  bets: Bet[];
  sportsEvents: SportsEvent[];
  deposits: Deposit[];
  withdrawals: Withdrawal[];
  notifications: Notification[];
  referrals: Referral[];
  auditLogs: AuditLog[];
}

const DEFAULT_DB: DatabaseSchema = {
  users: [],
  wallets: [],
  transactions: [],
  bets: [],
  sportsEvents: [
    // Live Football
    {
      id: 'f1',
      sport: 'football',
      homeTeam: 'Gor Mahia',
      awayTeam: 'AFC Leopards',
      homeOdds: 2.10,
      drawOdds: 3.10,
      awayOdds: 3.40,
      status: 'live',
      score: '1-0',
      minute: 64,
      startTime: new Date().toISOString(),
    },
    {
      id: 'f2',
      sport: 'football',
      homeTeam: 'Tusker FC',
      awayTeam: 'Bandari FC',
      homeOdds: 1.85,
      drawOdds: 3.20,
      awayOdds: 4.20,
      status: 'live',
      score: '2-2',
      minute: 78,
      startTime: new Date().toISOString(),
    },
    // Pre-match Football
    {
      id: 'f3',
      sport: 'football',
      homeTeam: 'Kenya Police FC',
      awayTeam: 'Kariobangi Sharks',
      homeOdds: 2.45,
      drawOdds: 2.90,
      awayOdds: 2.80,
      status: 'pre-match',
      startTime: new Date(Date.now() + 3600000 * 3).toISOString(), // 3 hours from now
    },
    {
      id: 'f4',
      sport: 'football',
      homeTeam: 'Shabana FC',
      awayTeam: 'Ulinzi Stars',
      homeOdds: 3.10,
      drawOdds: 3.00,
      awayOdds: 2.20,
      status: 'pre-match',
      startTime: new Date(Date.now() + 3600000 * 24).toISOString(), // tomorrow
    },
    // Basketball
    {
      id: 'b1',
      sport: 'basketball',
      homeTeam: 'Nairobi City Thunder',
      awayTeam: 'KPA Basketball',
      homeOdds: 1.55,
      drawOdds: 12.00, // drawing is rare but offered as standard
      awayOdds: 2.40,
      status: 'live',
      score: '78-72',
      minute: 34, // Q4
      startTime: new Date().toISOString(),
    },
    {
      id: 'b2',
      sport: 'basketball',
      homeTeam: 'Equity Dumas',
      awayTeam: 'Ulinzi Warriors',
      homeOdds: 1.95,
      drawOdds: 11.00,
      awayOdds: 1.95,
      status: 'pre-match',
      startTime: new Date(Date.now() + 3600000 * 5).toISOString(),
    },
    // Tennis
    {
      id: 't1',
      sport: 'tennis',
      homeTeam: 'Angella Okutoyi',
      awayTeam: 'Sada Nahimana',
      homeOdds: 1.45,
      drawOdds: 22.00,
      awayOdds: 2.65,
      status: 'live',
      score: '6-4, 4-3',
      minute: 85,
      startTime: new Date().toISOString(),
    },
    // Rugby
    {
      id: 'r1',
      sport: 'rugby',
      homeTeam: 'Kabras Sugar RFC',
      awayTeam: 'KCB Rugby',
      homeOdds: 1.65,
      drawOdds: 18.00,
      awayOdds: 2.25,
      status: 'pre-match',
      startTime: new Date(Date.now() + 3600000 * 48).toISOString(),
    },
    // Volleyball
    {
      id: 'v1',
      sport: 'volleyball',
      homeTeam: 'Kenya Pipeline (W)',
      awayTeam: 'KCB Volleyball (W)',
      homeOdds: 1.70,
      drawOdds: 15.00,
      awayOdds: 2.15,
      status: 'live',
      score: '2-1 sets (25-22, 21-25, 25-18)',
      startTime: new Date().toISOString(),
    },
    // eSports
    {
      id: 'e1',
      sport: 'esports',
      homeTeam: 'Moose Esports',
      awayTeam: 'Savannah Titans',
      homeOdds: 1.80,
      drawOdds: 5.50,
      awayOdds: 1.95,
      status: 'live',
      score: '1-0',
      minute: 22,
      startTime: new Date().toISOString(),
    }
  ],
  deposits: [],
  withdrawals: [],
  notifications: [],
  referrals: [],
  auditLogs: []
};

// Singleton memory cache
let dbCache: DatabaseSchema | null = null;

export function getDb(): DatabaseSchema {
  if (dbCache) {
    return dbCache;
  }

  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const data = fs.readFileSync(DB_FILE_PATH, 'utf-8');
      dbCache = JSON.parse(data);
    } else {
      // Create seed database
      const hash = bcrypt.hashSync('AdminPassword123!', 10);
      const adminUser: User = {
        id: 'admin-1',
        name: 'BetKenya Admin',
        email: 'admin@betkenya.com',
        phone: '+254700000000',
        passwordHash: hash,
        role: 'admin',
        status: 'active',
        isVerified: true,
        createdAt: new Date().toISOString()
      };

      const adminWallet: Wallet = {
        userId: 'admin-1',
        mainBalance: 1000000,
        bonusBalance: 0,
        totalDeposits: 0,
        totalWithdrawals: 0,
        totalWinnings: 0
      };

      const seedDb: DatabaseSchema = {
        ...DEFAULT_DB,
        users: [adminUser],
        wallets: [adminWallet]
      };

      fs.writeFileSync(DB_FILE_PATH, JSON.stringify(seedDb, null, 2));
      dbCache = seedDb;
    }
  } catch (error) {
    console.error('Error loading database:', error);
    dbCache = DEFAULT_DB;
  }

  return dbCache!;
}

export function saveDb(data: DatabaseSchema) {
  try {
    dbCache = data;
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('Error writing to database:', error);
  }
}

// Generate IDs
export function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}
