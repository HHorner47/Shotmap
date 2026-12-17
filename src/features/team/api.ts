import { firstUpdated, getSupabase } from '../../shared/db';
import type { Team, TeamContext, TeamInvite, TeamMember, TeamRole } from '../../shared/types';

// チームまわりのDB操作。teams と team_members には直接追加できないので、
// 作る・入るは create_team / join_team を呼ぶ（spec.md 6章）

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({ email, password });
  if (error) throw error;
}

/** 確認メールが必要な設定なら needsConfirm が true（まだログインしていない） */
export async function signUp(email: string, password: string): Promise<{ needsConfirm: boolean }> {
  const { data, error } = await getSupabase().auth.signUp({
    email,
    password,
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) throw error;
  return { needsConfirm: data.session === null };
}

const toRole = (role: string): TeamRole => (role === 'owner' ? 'owner' : 'member');

export async function listMyTeams(userId: string): Promise<TeamContext[]> {
  const { data, error } = await getSupabase()
    .from('team_members')
    .select('team_id, display_name, role, teams(name)')
    .eq('user_id', userId)
    .order('created_at');
  if (error) throw error;
  return data.map((row) => ({
    userId,
    teamId: row.team_id,
    teamName: row.teams?.name ?? '',
    role: toRole(row.role),
    displayName: row.display_name,
  }));
}

export async function createTeam(teamName: string, memberName: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('create_team', { team_name: teamName, member_name: memberName });
  if (error) throw error;
  return data;
}

export async function joinTeam(inviteCode: string, memberName: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('join_team', { invite_code: inviteCode, member_name: memberName });
  if (error) throw error;
  return data;
}

export async function getTeam(teamId: string): Promise<Team> {
  const { data, error } = await getSupabase().from('teams').select('*').eq('id', teamId).single();
  if (error) throw error;
  return data;
}

export async function renameTeam(team: Team, name: string): Promise<Team> {
  const { data, error } = await getSupabase()
    .from('teams')
    .update({ name })
    .eq('id', team.id)
    .eq('updated_at', team.updated_at)
    .select();
  if (error) throw error;
  return firstUpdated(data);
}

export async function listMembers(teamId: string): Promise<TeamMember[]> {
  const { data, error } = await getSupabase()
    .from('team_members')
    .select('*')
    .eq('team_id', teamId)
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function updateDisplayName(teamId: string, userId: string, displayName: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from('team_members')
    .update({ display_name: displayName })
    .eq('team_id', teamId)
    .eq('user_id', userId)
    .select();
  if (error) throw error;
  firstUpdated(data);
}

/** 本人が抜けるときも、ownerが外すときも使う。ownerの行は消せない（RLS） */
export async function removeMember(teamId: string, userId: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from('team_members')
    .delete()
    .eq('team_id', teamId)
    .eq('user_id', userId)
    .select();
  if (error) throw error;
  if (!data.length) throw new Error('外せませんでした。ownerは外せません');
}

export async function listInvites(teamId: string): Promise<TeamInvite[]> {
  const { data, error } = await getSupabase()
    .from('team_invites')
    .select('*')
    .eq('team_id', teamId)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createInvite(teamId: string): Promise<TeamInvite> {
  const { data, error } = await getSupabase().from('team_invites').insert({ team_id: teamId }).select().single();
  if (error) throw error;
  return data;
}

export async function deleteInvite(code: string): Promise<void> {
  const { error } = await getSupabase().from('team_invites').delete().eq('code', code);
  if (error) throw error;
}
