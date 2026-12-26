export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export type Level = 'P25' | 'P50' | 'P100' | 'P250' | 'P500' | 'P1000';

export type User = {
  id: string;
  name: string;
  email: string;
  age: number | null;
  region: string | null;
  level: Level | null;
  /** Créneaux où le joueur est libre, par exemple « 2026-12-26 17:00 ». */
  availableSlots: string[];
  isAdmin: boolean;
  isBanned: boolean;
  banReason: string | null;
  emailNotifications: boolean;
  /** Absent des profils gardés sur l'appareil avant cet ajout : seul `false` compte. */
  emailVerified?: boolean;
};

export type MatchGroupMember = {
  id: string;
  userId: string;
  user: Pick<User, 'id' | 'name' | 'isAdmin'>;
};

export type TimeVote = {
  id: string;
  userId: string;
  time: string;
  user: { id: string; name: string };
};

export type CourtBookingVote = {
  id: string;
  userId: string;
  user: { id: string; name: string };
};

export type MatchGroup = {
  id: string;
  level: Level;
  region: string;
  date: string;
  /** Horaire du groupe. Vide pour les anciens groupes, qui votent l'heure dans le chat. */
  time: string | null;
  isDuo: boolean;
  status: 'OPEN' | 'FULL' | 'CONFIRMED' | 'CANCELLED';
  confirmedTime: string | null;
  courtBooked: boolean;
  members: MatchGroupMember[];
  timeVotes: TimeVote[];
  courtBookingVotes: CourtBookingVote[];
  unreadCount: number;
};

/** Trace d'un groupe, gardée même après la remise à zéro du cycle. */
export type MatchHistory = Pick<
  MatchGroup,
  'id' | 'level' | 'region' | 'date' | 'isDuo' | 'status' | 'confirmedTime' | 'courtBooked'
> & { playerNames: string[]; createdAt: string };

export type CycleDate = {
  date: string;
  label: string;
  /** Horaires qu'on peut encore choisir ce jour-là. */
  times: string[];
};

export type Message = {
  id: string;
  groupId: string;
  userId: string | null;
  content: string;
  createdAt: string;
  user: { id: string; name: string; isAdmin: boolean } | null;
};

export type DirectMessage = {
  id: string;
  senderId: string;
  recipientId: string;
  content: string;
  createdAt: string;
};

export type DuoInvitePlayer = Pick<User, 'id' | 'name' | 'level' | 'region'>;

/** Invitation à jouer en binôme : elle n'a d'effet que si l'invité l'accepte. */
export type DuoInvite = {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
  createdAt: string;
  respondedAt: string | null;
  from: DuoInvitePlayer;
  to: DuoInvitePlayer;
};

export type Conversation = {
  userId: string;
  name: string;
  lastMessage: string;
  lastMessageAt: string;
  fromMe: boolean;
  unreadCount: number;
};

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Appelé quand le serveur répond « compte banni » ou « email non confirmé » : l'app recharge le profil pour afficher le bon écran. */
let onBanned: (() => void) | null = null;
export function setBannedHandler(handler: (() => void) | null) {
  onBanned = handler;
}

async function request<T>(
  path: string,
  options: { method?: string; token?: string | null; body?: unknown } = {}
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 403 && (data.banned || data.unverified)) onBanned?.();
    throw new ApiError(response.status, data.error ?? 'Request failed');
  }
  return data as T;
}

export const api = {
  register: (name: string, email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/register', { method: 'POST', body: { name, email, password } }),

  verifyEmail: (token: string, code: string) =>
    request<{ user: User }>('/auth/verify-email', { method: 'POST', token, body: { code } }),

  resendVerification: (token: string) =>
    request<{ user: User }>('/auth/resend-verification', { method: 'POST', token }),

  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: { email, password } }),

  forgotPassword: (email: string) =>
    request<{ resetCode: string; expiresInMinutes: number }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    }),

  verifyResetCode: (email: string, code: string) =>
    request<{ valid: boolean }>('/auth/verify-reset-code', {
      method: 'POST',
      body: { email, code },
    }),

  resetPassword: (email: string, code: string, newPassword: string) =>
    request<{ token: string; user: User }>('/auth/reset-password', {
      method: 'POST',
      body: { email, code, newPassword },
    }),

  getMe: (token: string) => request<User>('/profile/me', { token }),

  updateProfile: (
    token: string,
    data: { age?: number; region?: string; level?: Level; availableSlots?: string[]; emailNotifications?: boolean }
  ) =>
    request<User>('/profile/me', { method: 'PUT', token, body: data }),

  getCycle: (token: string) => request<{ cycleStart: string; dates: CycleDate[] }>('/matching/cycle', { token }),

  findMatch: (token: string) => request<{ groups: MatchGroup[] }>('/matching/find', { method: 'POST', token }),

  sendDuoInvite: (token: string, partnerId: string) =>
    request<{ invite: DuoInvite }>('/matching/duo-invites', { method: 'POST', token, body: { partnerId } }),

  getDuoInvites: (token: string) =>
    request<{ received: DuoInvite[]; sent: DuoInvite[] }>('/matching/duo-invites', { token }),

  acceptDuoInvite: (token: string, id: string) =>
    request<{ groups: MatchGroup[] }>(`/matching/duo-invites/${id}/accept`, { method: 'POST', token }),

  declineDuoInvite: (token: string, id: string) =>
    request<{ ok: true }>(`/matching/duo-invites/${id}/decline`, { method: 'POST', token }),

  cancelDuoInvite: (token: string, id: string) =>
    request<{ ok: true }>(`/matching/duo-invites/${id}/cancel`, { method: 'POST', token }),

  searchPlayers: (token: string, query: string) =>
    request<{ players: Pick<User, 'id' | 'name' | 'level' | 'region'>[] }>(
      `/players/search?q=${encodeURIComponent(query)}`,
      { token }
    ),

  getMatchStatus: (token: string) => request<{ groups: MatchGroup[] }>('/matching/status', { token }),

  getMessages: (token: string, groupId: string) =>
    request<{ messages: Message[] }>(`/messages/${groupId}`, { token }),

  getSavedPlayers: (token: string) =>
    request<{ players: Pick<User, 'id' | 'name' | 'level'>[] }>('/players/saved', { token }),

  savePlayer: (token: string, playerId: string) =>
    request<{ ok: true }>(`/players/${playerId}/save`, { method: 'POST', token }),

  unsavePlayer: (token: string, playerId: string) =>
    request<{ ok: true }>(`/players/${playerId}/save`, { method: 'DELETE', token }),

  getBlockedPlayers: (token: string) =>
    request<{ players: Pick<User, 'id' | 'name' | 'level'>[] }>('/players/blocked', { token }),

  blockPlayer: (token: string, playerId: string) =>
    request<{ ok: true }>(`/players/${playerId}/block`, { method: 'POST', token }),

  unblockPlayer: (token: string, playerId: string) =>
    request<{ ok: true }>(`/players/${playerId}/block`, { method: 'DELETE', token }),

  reportPlayer: (token: string, playerId: string, reason: string) =>
    request<{ ok: true }>(`/players/${playerId}/report`, { method: 'POST', token, body: { reason } }),

  getDirectMessages: (token: string, userId: string) =>
    request<{ messages: DirectMessage[] }>(`/dm/${userId}`, { token }),

  getConversations: (token: string) =>
    request<{ conversations: Conversation[] }>('/dm/conversations', { token }),

  getUnreadDmCount: (token: string) =>
    request<{ count: number }>('/dm/unread-count', { token }),

  getAdminGroups: (token: string) => request<{ groups: MatchGroup[] }>('/admin/groups', { token }),

  getAdminHistory: (token: string) => request<{ matches: MatchHistory[] }>('/admin/history', { token }),

  getAdminPlayers: (token: string) => request<{ players: User[] }>('/admin/players', { token }),

  getBannedPlayers: (token: string) =>
    request<{ players: User[]; count: number }>('/admin/banned-players', { token }),

  getAdminReports: (token: string) =>
    request<{ reports: Array<{ id: string; reason: string; createdAt: string; reportedUser: { id: string; name: string; email: string; isBanned: boolean }; user: { id: string; name: string } }> }>('/admin/reports', { token }),

  banPlayer: (token: string, playerId: string, reason?: string) =>
    request<{ ok: boolean }>(`/admin/players/${playerId}/ban`, { method: 'POST', token, body: { reason } }),

  addPlayerToGroup: (
    token: string,
    groupId: string,
    data: { mode: 'register'; name: string; email: string; password: string } | { mode: 'login'; email: string; password: string }
  ) =>
    request<{ player: User; group: MatchGroup }>(`/admin/groups/${groupId}/add-player`, {
      method: 'POST',
      token,
      body: data,
    }),
};

export const LEVELS: Level[] = ['P25', 'P50', 'P100', 'P250', 'P500', 'P1000'];
