import { describe, expect, it } from 'vitest';
import {
  evaluateBriefFreshness,
  getUnavailableSources,
  parseBriefHtmlJson,
} from '../morningBriefs';
import type { MorningBriefManifest } from '@/types/models';

const SAMPLE_MANIFEST: MorningBriefManifest = {
  schema: 'morning-brief-manifest/v1',
  updated_at: '2026-12-31T12:53:43+05:30',
  runs: [
    {
      date: '2026-12-30',
      weekday: 'Wednesday',
      file: 'morning-brief_2026-12-30.html',
      generated_at: '2026-12-30T12:07:32+05:30',
      headline: 'Payments sit at the centre.',
      needs_attention: 41,
      by_source: { email: null, teams: null, meetings: null, whatsapp: 41 },
      sections: ['needs_attention'],
    },
    {
      date: '2026-12-31',
      weekday: 'Thursday',
      file: 'morning-brief_2026-12-31.html',
      generated_at: '2026-12-31T12:53:43+05:30',
      headline: 'Four short calls, Surya.',
      needs_attention: 25,
      by_source: { email: 15, teams: 4, meetings: 0, whatsapp: 6, calendar_prep: 2 },
      sections: ['needs_attention', 'meetings_since_last_brief'],
    },
  ],
};

describe('morningBriefs', () => {
  it('extracts and unescapes brief-data JSON from HTML', () => {
    const html = `<!doctype html><html><body>
      <script type="application/json" id="brief-data">
        {"date":"2026-12-31","weekday":"Thursday","generated_at":"2026-12-31T12:53:43+05:30","headline":"Test <\\/b> brief","sections":[{"id":"needs_attention","title":"Needs attention","item_count":1,"items":[{"rank":1,"title":"Check Wi-Fi","text":"Query needed"}]}]}
      </script>
    </body></html>`;
    const parsed = parseBriefHtmlJson(html);
    expect(parsed.date).toBe('2026-12-31');
    expect(parsed.headline).toBe('Test </b> brief');
    expect(parsed.sections[0].items[0].title).toBe('Check Wi-Fi');
  });

  it('flags stale status when viewing an older run while a newer brief exists', () => {
    const status = evaluateBriefFreshness(
      SAMPLE_MANIFEST,
      '2026-12-30',
      SAMPLE_MANIFEST.runs[0].by_source,
      new Date('2026-12-31T14:00:00+05:30'),
    );
    expect(status.isViewingOlderRun).toBe(true);
    expect(status.latestRun?.date).toBe('2026-12-31');
    expect(status.warningTitle).toContain('Not viewing the latest brief');
    expect(status.unavailableSources).toEqual(['Email', 'Teams', 'Granola Meetings']);
  });

  it('flags missing brief on a weekday after 12:15 PM IST', () => {
    // 2027-01-01 is Friday, 13:00 IST -> past 12:15 PM IST, latest run is still 2026-12-31
    const status = evaluateBriefFreshness(
      SAMPLE_MANIFEST,
      '2026-12-31',
      SAMPLE_MANIFEST.runs[1].by_source,
      new Date('2027-01-01T13:00:00+05:30'),
    );
    expect(status.isViewingOlderRun).toBe(false);
    expect(status.isTodayMissing).toBe(true);
    expect(status.warningTitle).toContain("Today's brief hasn't arrived yet");
  });

  it('distinguishes null (unavailable) from 0 (read, nothing came up)', () => {
    expect(
      getUnavailableSources({ email: 15, teams: 4, meetings: 0, whatsapp: 6, calendar_prep: 2 }),
    ).toEqual([]);
    expect(
      getUnavailableSources({ email: null, teams: 0, meetings: null, whatsapp: 6 }),
    ).toEqual(['Email', 'Granola Meetings']);
  });
});
