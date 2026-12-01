export type SeasonStatus = 'upcoming' | 'active' | 'completed' | 'archived';

export interface Season {
  id?: string;
  name: string;
  description: string;
  theme?: string;
  startAt: Date | any;
  endAt: Date | any;
  status: SeasonStatus;
  rewards?: any;
  createdAt?: any;
  updatedAt?: any;
}

export interface TournamentParticipant {
  uid: string;
  displayName?: string;
  avatarUrl?: string;
  seed?: number;
  eliminated?: boolean;
  finalPlacement?: number;
  registeredAt?: any;
}

export interface TournamentMatchData {
  id?: string;
  round: number;
  playerA?: TournamentParticipant | null;
  playerB?: TournamentParticipant | null;
  winnerUid?: string;
  status: 'pending' | 'ready' | 'in_progress' | 'completed';
  nextMatchId?: string;
}

export interface TournamentData {
  id?: string;
  title: string;
  status: 'registration' | 'active' | 'completed' | 'cancelled';
  participantsCount: number;
  capacity: number;
  registrationDeadline?: any;
  seasonId?: string;
  createdAt?: any;
}
