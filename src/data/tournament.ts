import { CHARACTER_LIST } from './characters/index.ts';
import type { ArenaId } from './arenas/index.ts';
import type { AiDifficulty, CharacterId } from '../engine/types.ts';

export interface ArcadeLadderState {
  active: boolean;
  playerChar: CharacterId;
  opponents: { charId: CharacterId; name: string; diff: AiDifficulty; arena: ArenaId; isBoss: boolean }[];
  stageIndex: number;
  wins: number;
  startedAtMs: number;
}

export interface TournamentPlayer {
  id: string;
  name: string;
  charId: CharacterId;
}

export interface BracketMatch {
  round: number;
  index: number;
  p1: TournamentPlayer | null;
  p2: TournamentPlayer | null;
  winner: TournamentPlayer | null;
}

export interface TournamentState {
  active: boolean;
  size: 4 | 8 | 16;
  players: TournamentPlayer[];
  matches: BracketMatch[];
  currentMatchIdx: number;
  champion: TournamentPlayer | null;
}

const TRIALS_KEY = 'selloken_nx_trials_v1';
const ARCADE_BEST_KEY = 'selloken_nx_arcade_best_v1';

export function buildArcadeLadder(playerChar: CharacterId): ArcadeLadderState {
  const pool = CHARACTER_LIST.filter((c) => c.id !== playerChar).map((c) => c.id);
  const arenas: ArenaId[] = ['sky_tournament', 'sello_office', 'cyber_dojo', 'crimson_sanctum'];
  const opponents: ArcadeLadderState['opponents'] = [
    { charId: pool[0] ?? 'vex', name: pool[0]?.toUpperCase() ?? 'VEX', diff: 'EASY', arena: arenas[0], isBoss: false },
    { charId: pool[1] ?? 'marcus', name: pool[1]?.toUpperCase() ?? 'MARCUS', diff: 'MEDIUM', arena: arenas[1], isBoss: false },
    { charId: pool[2] ?? 'nova', name: pool[2]?.toUpperCase() ?? 'NOVA', diff: 'HARD', arena: arenas[2], isBoss: false },
    { charId: playerChar === 'kaze' ? 'vex' : 'kaze', name: 'BOSS: OVERLORD', diff: 'HARD', arena: arenas[3], isBoss: true }
  ];
  return {
    active: true,
    playerChar,
    opponents,
    stageIndex: 0,
    wins: 0,
    startedAtMs: Date.now()
  };
}

export function loadCompletedTrials(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(TRIALS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function markTrialCompleted(charId: CharacterId, routeName: string): void {
  const map = loadCompletedTrials();
  map[`${charId}::${routeName}`] = true;
  try {
    localStorage.setItem(TRIALS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota
  }
}

export function loadArcadeBestMs(): number | null {
  try {
    const raw = localStorage.getItem(ARCADE_BEST_KEY);
    return raw ? Number(raw) : null;
  } catch {
    return null;
  }
}

export function recordArcadeWinTime(ms: number): void {
  const prev = loadArcadeBestMs();
  if (prev === null || ms < prev) {
    try {
      localStorage.setItem(ARCADE_BEST_KEY, String(Math.round(ms)));
    } catch {
      // ignore
    }
  }
}

export function createTournamentBracket(players: TournamentPlayer[], size: 4 | 8 | 16): TournamentState {
  const padded = [...players];
  const fallbackChars: CharacterId[] = ['kaze', 'vex', 'marcus', 'nova'];
  while (padded.length < size) {
    const i = padded.length;
    padded.push({
      id: `bot_${i}`,
      name: `CPU #${i + 1}`,
      charId: fallbackChars[i % fallbackChars.length]
    });
  }
  const shuffled = padded.slice(0, size).sort(() => Math.random() - 0.5);

  const matches: BracketMatch[] = [];
  let count = size / 2;
  let round = 1;
  while (count >= 1) {
    for (let i = 0; i < count; i++) {
      matches.push({
        round,
        index: i,
        p1: round === 1 ? shuffled[i * 2] : null,
        p2: round === 1 ? shuffled[i * 2 + 1] : null,
        winner: null
      });
    }
    count = count / 2;
    round++;
  }

  return {
    active: true,
    size,
    players: shuffled,
    matches,
    currentMatchIdx: 0,
    champion: null
  };
}

export function recordTournamentWinner(state: TournamentState, winnerSlot: 1 | 2): TournamentState {
  const nextMatches = state.matches.map((m) => ({ ...m }));
  const cur = nextMatches[state.currentMatchIdx];
  if (!cur) return state;
  const winPlayer = winnerSlot === 1 ? cur.p1 : cur.p2;
  cur.winner = winPlayer;

  const nextRoundMatch = nextMatches.find(
    (m) => m.round === cur.round + 1 && m.index === Math.floor(cur.index / 2)
  );
  if (nextRoundMatch && winPlayer) {
    if (cur.index % 2 === 0) nextRoundMatch.p1 = winPlayer;
    else nextRoundMatch.p2 = winPlayer;
  }

  const nextIdx = nextMatches.findIndex((m) => !m.winner && m.p1 && m.p2);
  return {
    ...state,
    matches: nextMatches,
    currentMatchIdx: nextIdx,
    champion: nextIdx === -1 ? winPlayer : null,
    active: nextIdx !== -1
  };
}
