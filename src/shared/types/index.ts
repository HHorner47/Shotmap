import type { Tables } from './database';

export type { Database, Json, Tables, TablesInsert, TablesUpdate } from './database';

// DBの1行の型。DBから作った型に名前を付けるだけで、作り直さない（AGENTS.md 6章）
export type Team = Tables<'teams'>;
export type TeamMember = Tables<'team_members'>;
export type TeamInvite = Tables<'team_invites'>;
export type Site = Tables<'sites'>;
export type Plan = Tables<'plans'>;
export type Room = Tables<'rooms'>;
export type ShotPoint = Tables<'shot_points'>;
export type Photo = Tables<'photos'>;
export type Report = Tables<'reports'>;
export type ReportPhoto = Tables<'report_photos'>;

export type TeamRole = 'owner' | 'member';

/** いま開いているチームと、その中での自分。App から各機能に渡す */
export type TeamContext = {
  userId: string;
  teamId: string;
  teamName: string;
  role: TeamRole;
  displayName: string;
};

export { PHOTO_LABELS, toPhotoLabel, type PhotoLabel } from './labels';
