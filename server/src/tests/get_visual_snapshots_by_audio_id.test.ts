import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { audioFilesTable, visualSnapshotsTable } from '../db/schema';
import { type GetVisualSnapshotsByAudioIdInput } from '../schema';
import { getVisualSnapshotsByAudioId } from '../handlers/get_visual_snapshots_by_audio_id';
import { eq } from 'drizzle-orm';

describe('getVisualSnapshotsByAudioId', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let audioFileId: number;
  let secondAudioFileId: number;

  beforeEach(async () => {
    // Create test audio files
    const audioFile1 = await db.insert(audioFilesTable)
      .values({
        filename: 'test1.mp3',
        original_filename: 'original1.mp3',
        file_size: 1000000,
        duration: 180,
        file_type: 'mp3',
        file_path: '/uploads/test1.mp3'
      })
      .returning()
      .execute();

    const audioFile2 = await db.insert(audioFilesTable)
      .values({
        filename: 'test2.wav',
        original_filename: 'original2.wav',
        file_size: 2000000,
        duration: 240,
        file_type: 'wav',
        file_path: '/uploads/test2.wav'
      })
      .returning()
      .execute();

    audioFileId = audioFile1[0].id;
    secondAudioFileId = audioFile2[0].id;
  });

  it('should return visual snapshots for specific audio file', async () => {
    // Create test visual snapshots
    await db.insert(visualSnapshotsTable)
      .values([
        {
          audio_file_id: audioFileId,
          snapshot_filename: 'visual1.png',
          snapshot_path: '/snapshots/visual1.png',
          visual_config: '{"type": "waveform", "color": "blue"}'
        },
        {
          audio_file_id: audioFileId,
          snapshot_filename: 'visual2.png',
          snapshot_path: '/snapshots/visual2.png',
          visual_config: '{"type": "spectrogram", "color": "red"}'
        },
        {
          audio_file_id: secondAudioFileId,
          snapshot_filename: 'visual3.png',
          snapshot_path: '/snapshots/visual3.png',
          visual_config: '{"type": "waveform", "color": "green"}'
        }
      ])
      .execute();

    const input: GetVisualSnapshotsByAudioIdInput = {
      audio_file_id: audioFileId
    };

    const result = await getVisualSnapshotsByAudioId(input);

    expect(result).toHaveLength(2);
    expect(result[0].audio_file_id).toEqual(audioFileId);
    expect(result[0].snapshot_filename).toEqual('visual1.png');
    expect(result[0].snapshot_path).toEqual('/snapshots/visual1.png');
    expect(result[0].visual_config).toEqual('{"type": "waveform", "color": "blue"}');
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].id).toBeDefined();

    expect(result[1].audio_file_id).toEqual(audioFileId);
    expect(result[1].snapshot_filename).toEqual('visual2.png');
    expect(result[1].snapshot_path).toEqual('/snapshots/visual2.png');
    expect(result[1].visual_config).toEqual('{"type": "spectrogram", "color": "red"}');
    expect(result[1].created_at).toBeInstanceOf(Date);
    expect(result[1].id).toBeDefined();
  });

  it('should return empty array when no snapshots exist for audio file', async () => {
    const input: GetVisualSnapshotsByAudioIdInput = {
      audio_file_id: audioFileId
    };

    const result = await getVisualSnapshotsByAudioId(input);

    expect(result).toHaveLength(0);
    expect(result).toEqual([]);
  });

  it('should return empty array when audio file id does not exist', async () => {
    const input: GetVisualSnapshotsByAudioIdInput = {
      audio_file_id: 99999 // Non-existent ID
    };

    const result = await getVisualSnapshotsByAudioId(input);

    expect(result).toHaveLength(0);
    expect(result).toEqual([]);
  });

  it('should only return snapshots for the specified audio file', async () => {
    // Create snapshots for both audio files
    await db.insert(visualSnapshotsTable)
      .values([
        {
          audio_file_id: audioFileId,
          snapshot_filename: 'first_audio_visual.png',
          snapshot_path: '/snapshots/first_audio_visual.png',
          visual_config: '{"type": "waveform"}'
        },
        {
          audio_file_id: secondAudioFileId,
          snapshot_filename: 'second_audio_visual.png',
          snapshot_path: '/snapshots/second_audio_visual.png',
          visual_config: '{"type": "spectrogram"}'
        }
      ])
      .execute();

    const input: GetVisualSnapshotsByAudioIdInput = {
      audio_file_id: secondAudioFileId
    };

    const result = await getVisualSnapshotsByAudioId(input);

    expect(result).toHaveLength(1);
    expect(result[0].audio_file_id).toEqual(secondAudioFileId);
    expect(result[0].snapshot_filename).toEqual('second_audio_visual.png');
    expect(result[0].snapshot_path).toEqual('/snapshots/second_audio_visual.png');
    expect(result[0].visual_config).toEqual('{"type": "spectrogram"}');
  });

  it('should preserve all visual snapshot fields correctly', async () => {
    const testConfig = '{"type": "frequency_bars", "colors": ["#ff0000", "#00ff00"], "size": {"width": 800, "height": 600}}';
    
    await db.insert(visualSnapshotsTable)
      .values({
        audio_file_id: audioFileId,
        snapshot_filename: 'complex_visual.png',
        snapshot_path: '/snapshots/complex/complex_visual.png',
        visual_config: testConfig
      })
      .execute();

    const input: GetVisualSnapshotsByAudioIdInput = {
      audio_file_id: audioFileId
    };

    const result = await getVisualSnapshotsByAudioId(input);

    expect(result).toHaveLength(1);
    const snapshot = result[0];
    
    expect(snapshot.audio_file_id).toEqual(audioFileId);
    expect(snapshot.snapshot_filename).toEqual('complex_visual.png');
    expect(snapshot.snapshot_path).toEqual('/snapshots/complex/complex_visual.png');
    expect(snapshot.visual_config).toEqual(testConfig);
    expect(snapshot.id).toBeDefined();
    expect(typeof snapshot.id).toBe('number');
    expect(snapshot.created_at).toBeInstanceOf(Date);
  });

  it('should verify snapshots are saved in database', async () => {
    await db.insert(visualSnapshotsTable)
      .values({
        audio_file_id: audioFileId,
        snapshot_filename: 'test_verify.png',
        snapshot_path: '/snapshots/test_verify.png',
        visual_config: '{"type": "test"}'
      })
      .execute();

    const result = await getVisualSnapshotsByAudioId({ audio_file_id: audioFileId });

    // Verify in database
    const dbSnapshots = await db.select()
      .from(visualSnapshotsTable)
      .where(eq(visualSnapshotsTable.audio_file_id, audioFileId))
      .execute();

    expect(result).toHaveLength(1);
    expect(dbSnapshots).toHaveLength(1);
    expect(result[0].id).toEqual(dbSnapshots[0].id);
    expect(result[0].snapshot_filename).toEqual(dbSnapshots[0].snapshot_filename);
    expect(result[0].audio_file_id).toEqual(dbSnapshots[0].audio_file_id);
  });
});