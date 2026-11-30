import { getSupabaseClient } from '../../config/supabase.js';
import { toDatabaseError } from '../../utils/database-error.js';

export async function createShowingRecord(showing) {
  const { data, error } = await getSupabaseClient()
    .from('showings')
    .insert(showing)
    .select('*')
    .single();
  if (error) throw toDatabaseError(error, 'showings');
  return data;
}

export async function listUpcomingShowingRecords(today) {
  const { data, error } = await getSupabaseClient()
    .from('showings')
    .select('*')
    .gte('showing_date', today)
    .order('showing_date', { ascending: true })
    .order('slot_start', { ascending: true });
  if (error) throw toDatabaseError(error, 'showings');
  return data;
}

export async function getShowingRecord(id) {
  const { data, error } = await getSupabaseClient()
    .from('showings')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw toDatabaseError(error, 'showings');
  return data;
}

export async function deleteShowingRecord(id) {
  const { data, error } = await getSupabaseClient()
    .from('showings')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();
  if (error) throw toDatabaseError(error, 'showings');
  return data;
}
