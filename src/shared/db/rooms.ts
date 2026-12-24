import { z } from 'zod';
import type { Point } from '../geometry';
import { checkPolygon } from '../geometry/polygon';
import type { Plan, Room } from '../types';
import { getSupabase } from './client';
import { firstUpdated } from './errors';

const verticesSchema = z.array(z.object({ x: z.number(), y: z.number() })).min(3);
const nameSchema = z.string().trim().min(1, '部屋名を入力してください');

export type PlanRoom = Omit<Room, 'vertices'> & { vertices: Point[] };

function parseRoom(row: Room): PlanRoom {
  const vertices = verticesSchema.safeParse(row.vertices);
  if (!vertices.success) throw new Error('部屋の頂点を読み込めませんでした');
  return { ...row, vertices: vertices.data };
}

export async function listRooms(planId: string) {
  const { data, error } = await getSupabase().from('rooms').select('*')
    .eq('plan_id', planId).order('name');
  if (error) throw error;
  return data.map(parseRoom);
}

function points(plan: Plan, vertices: Point[]) {
  checkPolygon(vertices, plan.width, plan.height);
  return vertices.map(({ x, y }) => ({ x, y }));
}

export async function createRoom(plan: Plan, name: string, vertices: Point[]) {
  const { data, error } = await getSupabase().from('rooms').insert({
    site_id: plan.site_id, plan_id: plan.id, plan_image_path: plan.image_path,
    name: nameSchema.parse(name), vertices: points(plan, vertices),
  }).select();
  if (error) throw error;
  return parseRoom(firstUpdated(data));
}

export async function updateRoom(plan: Plan, room: Room, name: string, vertices?: Point[]) {
  const { data, error } = await getSupabase().from('rooms').update({
    name: nameSchema.parse(name),
    ...(vertices ? { vertices: points(plan, vertices) } : {}),
  }).eq('id', room.id).eq('plan_id', plan.id).eq('updated_at', room.updated_at).select();
  if (error) throw error;
  return parseRoom(firstUpdated(data));
}

export async function resetRoom(plan: Plan, room: Room, vertices: Point[]) {
  const { data, error } = await getSupabase().rpc('reset_room_vertices', {
    p_room_id: room.id, p_expected_updated_at: room.updated_at,
    p_expected_image_path: plan.image_path, p_vertices: points(plan, vertices),
  });
  if (error) throw error;
  return parseRoom(firstUpdated(data));
}

export async function deleteRoom(room: Room) {
  const { data, error } = await getSupabase().from('rooms').delete()
    .eq('id', room.id).eq('updated_at', room.updated_at).select('id');
  if (error) throw error;
  firstUpdated(data);
}
