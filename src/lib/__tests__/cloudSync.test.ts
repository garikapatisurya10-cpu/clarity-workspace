import { describe, expect, it } from 'vitest';
import { hashPin, isHashedPin, verifyPin } from '@/lib/pinSecurity';
import {
  mergeEntityRecords,
  milestoneToRow,
  scratchNoteToRow,
} from '@/data/cloudSync';
import type { Milestone, ScratchNote, Task } from '@/types/models';

describe('PIN security (PBKDF2-SHA256)', () => {
  it('hashes PINs with unique random salts and verifies accurately', async () => {
    const h1 = await hashPin('4829');
    const h2 = await hashPin('4829');

    expect(isHashedPin(h1)).toBe(true);
    expect(h1).not.toBe('4829');
    expect(h1).not.toBe(h2); // random salt per hash
    expect(await verifyPin('4829', h1)).toBe(true);
    expect(await verifyPin('4829', h2)).toBe(true);
    expect(await verifyPin('9999', h1)).toBe(false);
    expect(await verifyPin('', h1)).toBe(false);
  });

  it('still verifies legacy plaintext PINs so existing local installs never lock out', async () => {
    expect(isHashedPin('1234')).toBe(false);
    expect(await verifyPin('1234', '1234')).toBe(true);
    expect(await verifyPin('0000', '1234')).toBe(false);
  });
});

describe('Zero-data-loss cloud merge', () => {
  const makeTask = (id: string, title: string, updatedAt: string): Task => ({
    id,
    title,
    description: '',
    subtasks: [],
    dueDate: null,
    stageId: 'stage-todo',
    order: 0,
    milestoneId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt,
  });

  it('preserves and queues all local-only items when cloud is empty', () => {
    const local = [
      makeTask('t1', 'MacBook local task 1', '2026-12-01T10:00:00.000Z'),
      makeTask('t2', 'MacBook local task 2', '2026-12-02T10:00:00.000Z'),
    ];
    const res = mergeEntityRecords(local, [], (t) => t.updatedAt);

    expect(res.merged).toHaveLength(2);
    expect(res.toUpload).toHaveLength(2);
    expect(res.changedLocally).toBe(false);
  });

  it('merges union of local-only and cloud-only items and picks latest updatedAt on conflict', () => {
    const local = [
      makeTask('t-local', 'Offline edit on laptop', '2026-12-10T10:00:00.000Z'),
      makeTask('t-both-local-newer', 'Local newer title', '2026-12-10T12:00:00.000Z'),
      makeTask('t-both-cloud-newer', 'Old local title', '2026-12-10T09:00:00.000Z'),
    ];
    const cloud = [
      {
        item: makeTask('t-cloud', 'Added on iPhone', '2026-12-10T11:00:00.000Z'),
        updatedAt: '2026-12-10T11:00:00.000Z',
        deletedAt: null,
      },
      {
        item: makeTask('t-both-local-newer', 'Older cloud title', '2026-12-10T08:00:00.000Z'),
        updatedAt: '2026-12-10T08:00:00.000Z',
        deletedAt: null,
      },
      {
        item: makeTask('t-both-cloud-newer', 'Newer iPhone title', '2026-12-10T15:00:00.000Z'),
        updatedAt: '2026-12-10T15:00:00.000Z',
        deletedAt: null,
      },
    ];

    const res = mergeEntityRecords(local, cloud, (t) => t.updatedAt);
    const byId = new Map(res.merged.map((t) => [t.id, t]));

    expect(byId.get('t-local')?.title).toBe('Offline edit on laptop');
    expect(byId.get('t-cloud')?.title).toBe('Added on iPhone');
    expect(byId.get('t-both-local-newer')?.title).toBe('Local newer title');
    expect(byId.get('t-both-cloud-newer')?.title).toBe('Newer iPhone title');
    expect(res.toUpload.map((t) => t.id).sort()).toEqual(['t-both-local-newer', 't-local']);
    expect(res.changedLocally).toBe(true);
  });

  it('respects cloud soft-delete tombstones only when newer than local update', () => {
    const local = [
      makeTask('t-deleted', 'Should be removed', '2026-12-10T08:00:00.000Z'),
      makeTask('t-revived', 'Edited after cloud delete', '2026-12-10T14:00:00.000Z'),
    ];
    const cloud = [
      {
        item: makeTask('t-deleted', 'Deleted on phone', '2026-12-10T10:00:00.000Z'),
        updatedAt: '2026-12-10T10:00:00.000Z',
        deletedAt: '2026-12-10T10:00:00.000Z',
      },
      {
        item: makeTask('t-revived', 'Deleted earlier', '2026-12-10T09:00:00.000Z'),
        updatedAt: '2026-12-10T09:00:00.000Z',
        deletedAt: '2026-12-10T09:00:00.000Z',
      },
    ];

    const res = mergeEntityRecords(local, cloud, (t) => t.updatedAt);
    expect(res.merged.map((t) => t.id)).toEqual(['t-revived']);
    expect(res.toUpload.map((t) => t.id)).toEqual(['t-revived']);
  });
});

describe('Cloud HTML sanitization defense-in-depth', () => {
  it('sanitizes XSS payloads before writing Scratchbook notes and journals to Supabase', () => {
    const note: ScratchNote = {
      id: 'n1',
      title: 'Work notes',
      content: '<b>Safe</b><script>alert(1)</script><img src=x onerror=alert(2)>',
      pinned: false,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    };
    const row = scratchNoteToRow(note, 'user-1', 'work');
    expect(row.content).not.toContain('<script');
    expect(row.content).not.toContain('onerror');
    expect(row.content).toContain('Safe');

    const milestone: Milestone = {
      id: 'm1',
      title: 'Launch',
      description: '',
      targetDate: '2027-03-01',
      completed: false,
      journalHtml: '<p>Plan</p><iframe src="https://evil.test"></iframe>',
      createdAt: '2026-12-10T00:00:00.000Z',
    };
    const mRow = milestoneToRow(milestone, 'user-1', 'work', '2026-12-10T00:00:00.000Z');
    expect(mRow.journal_html).not.toContain('<iframe');
    expect(mRow.journal_html).toContain('Plan');
  });
});
