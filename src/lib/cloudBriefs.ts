import type {
  MorningBriefData,
  MorningBriefManifest,
  MorningBriefRunSummary,
} from '@/types/models';
import { getSupabaseClient } from './supabaseClient';
import type { BriefSource } from './morningBriefs';

/**
 * Uploads a parsed Morning Brief (from MacBook local folder or manual HTML import)
 * into Supabase `public.morning_briefs` so it is readable on iPhone & Windows too.
 */
export async function syncMorningBriefToCloud(
  brief: MorningBriefData,
  fileName?: string,
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || (typeof navigator !== 'undefined' && !navigator.onLine)) return false;

  const { data: sessionData } = await client.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (!userId) return false;

  const { error } = await client.from('morning_briefs').upsert(
    {
      user_id: userId,
      brief_date: brief.date,
      weekday: brief.weekday ?? '',
      file_name: fileName || `morning-brief_${brief.date}.html`,
      generated_at: brief.generated_at ?? new Date().toISOString(),
      headline: brief.headline ?? '',
      needs_attention: brief.counts?.needs_attention ?? 0,
      by_source: brief.counts?.by_source ?? {},
      sections_list: brief.sections.map((s) => s.id),
      payload: brief,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,brief_date' },
  );

  return !error;
}

/**
 * Cloud-backed BriefSource for reading synced Work Morning Briefs on iPhone, Windows,
 * or any device without direct access to the MacBook local folder.
 */
export function createCloudBriefSource(): BriefSource {
  return {
    kind: 'cloud',
    async listRuns(): Promise<MorningBriefManifest> {
      const client = getSupabaseClient();
      if (!client) throw new Error('Cloud sync is not configured.');

      const { data: sessionData } = await client.auth.getSession();
      const userId = sessionData.session?.user?.id;
      if (!userId) throw new Error('Sign in to Cloud Sync in Settings to view synced briefs.');

      const { data, error } = await client
        .from('morning_briefs')
        .select('brief_date, weekday, file_name, generated_at, headline, needs_attention, by_source, sections_list')
        .eq('user_id', userId)
        .order('brief_date', { ascending: false })
        .limit(30);

      if (error) throw new Error(`Could not load cloud briefs: ${error.message}`);

      const runs: MorningBriefRunSummary[] = (data ?? []).map((row) => ({
        date: String(row.brief_date),
        weekday: String(row.weekday ?? ''),
        file: String(row.file_name ?? `morning-brief_${row.brief_date}.html`),
        generated_at: String(row.generated_at ?? ''),
        headline: String(row.headline ?? ''),
        needs_attention: Number(row.needs_attention ?? 0),
        by_source: (row.by_source as MorningBriefRunSummary['by_source']) ?? {},
        sections: Array.isArray(row.sections_list) ? (row.sections_list as string[]) : [],
      }));

      return {
        schema: 'clarity-cloud-briefs-v1',
        updated_at: new Date().toISOString(),
        runs,
      };
    },
    async readBrief(fileNameOrDate: string): Promise<MorningBriefData> {
      const client = getSupabaseClient();
      if (!client) throw new Error('Cloud sync is not configured.');

      const { data: sessionData } = await client.auth.getSession();
      const userId = sessionData.session?.user?.id;
      if (!userId) throw new Error('Sign in to Cloud Sync in Settings to view synced briefs.');

      // Match either exact file_name or brief_date
      const dateMatch = fileNameOrDate.match(/(\d{4}-\d{2}-\d{2})/);
      const query = client
        .from('morning_briefs')
        .select('payload')
        .eq('user_id', userId);

      const { data, error } = dateMatch
        ? await query.eq('brief_date', dateMatch[1]).maybeSingle()
        : await query.eq('file_name', fileNameOrDate).maybeSingle();

      if (error || !data?.payload) {
        throw new Error(error ? error.message : 'Morning brief not found in cloud.');
      }

      return data.payload as MorningBriefData;
    },
  };
}
