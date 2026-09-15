import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { canPreloadAudio, getBufferedAhead, getBufferedPercent, TrackAudioPool } from './trackAudioPool';

function ranges(...values: [number, number][]): TimeRanges {
  return {
    length: values.length,
    start: (index) => values[index][0],
    end: (index) => values[index][1],
  };
}

class FakeAudio {
  src = '';
  preload: HTMLMediaElement['preload'] = 'none';
  currentTime = 0;
  duration = NaN;
  readyState = 0;
  buffered = ranges();
  error: MediaError | null = null;
  paused = true;
  loadCalls = 0;
  disconnectCalls = 0;
  events: string[] = [];

  load() {
    this.loadCalls += 1;
    this.readyState = 0;
    this.duration = NaN;
    this.currentTime = 0;
    this.buffered = ranges();
  }
  pause() {
    this.events.push('pause');
    this.paused = true;
  }
  removeAttribute(name: string) {
    if (name === 'src') this.src = '';
  }
  get element() { return this as unknown as HTMLAudioElement; }
}

function setup() {
  const created: FakeAudio[] = [];
  const pool = new TrackAudioPool(['/one.mp3', '/two.mp3', '/three.mp3'], {
    createAudio: () => {
      const audio = new FakeAudio();
      created.push(audio);
      return audio.element;
    },
    connect: (element) => {
      const audio = element as unknown as FakeAudio;
      return () => {
        audio.disconnectCalls += 1;
        audio.events.push('disconnect');
      };
    },
  });
  return { pool, created };
}

describe('TrackAudioPool', () => {
  it('starts a direct native MP3 load with auto preloading', () => {
    const { pool, created } = setup();
    assert.equal(pool.activate(0), created[0].element);
    assert.equal(created[0].src, '/one.mp3');
    assert.equal(created[0].preload, 'auto');
    assert.equal(created[0].loadCalls, 1);
    assert.equal(pool.currentIndex, 0);
  });

  it('upgrades metadata to auto without resetting the current buffer', () => {
    const { pool, created } = setup();
    pool.activate(0, 'metadata');
    assert.equal(created[0].preload, 'metadata');
    created[0].buffered = ranges([0, 10]);
    assert.equal(pool.activate(0, 'auto'), created[0].element);
    assert.equal(created[0].loadCalls, 1);
    assert.equal(created[0].preload, 'auto');
    assert.equal(created[0].buffered.end(0), 10);
  });

  it('prepares only one next element and deduplicates repeated preparation', () => {
    const { pool, created } = setup();
    pool.activate(0);
    pool.prepare(1);
    pool.prepare(1);
    pool.prepare(0);
    assert.equal(created.length, 2);
    assert.equal(created[1].src, '/two.mp3');
    assert.equal(created[1].preload, 'auto');
    assert.equal(created[1].loadCalls, 1);
    assert.equal(pool.currentIndex, 0);
  });

  it('promotes the exact prepared element without reloading or losing buffered data', () => {
    const { pool, created } = setup();
    pool.activate(0);
    pool.prepare(1);
    created[1].duration = 180;
    created[1].readyState = 3;
    created[1].buffered = ranges([0, 30]);
    const promoted = pool.activate(1);
    assert.equal(promoted, created[1].element);
    assert.equal(promoted?.duration, 180);
    assert.equal(promoted?.buffered.end(0), 30);
    assert.equal(promoted?.readyState, 3);
    assert.equal(created[1].loadCalls, 1);
    assert.equal(created[0].src, '');
    assert.equal(created[0].disconnectCalls, 1);
    assert.equal(pool.currentAudio, promoted);
  });

  it('cancels old and speculative requests when an unprepared track is selected', () => {
    const { pool, created } = setup();
    pool.activate(0);
    pool.prepare(1);
    pool.activate(2);
    assert.equal(created.length, 3);
    assert.equal(created[0].src, '');
    assert.equal(created[1].src, '');
    assert.equal(created[0].disconnectCalls, 1);
    assert.equal(created[1].disconnectCalls, 1);
    assert.equal(created.filter((audio) => audio.src).length, 1);
    assert.equal(pool.currentAudio, created[2].element);
  });

  it('replaces speculative work without disturbing the active track', () => {
    const { pool, created } = setup();
    pool.activate(0);
    pool.prepare(1);
    pool.prepare(2);
    assert.equal(created[0].loadCalls, 1);
    assert.equal(created[1].src, '');
    assert.equal(created[1].disconnectCalls, 1);
    assert.equal(created.filter((audio) => audio.src).length, 2);
    assert.equal(pool.currentAudio, created[0].element);
  });

  it('ignores invalid indices without changing active or prepared tracks', () => {
    const { pool, created } = setup();
    pool.activate(0);
    pool.prepare(1);
    for (const index of [-1, 3, 0.5, NaN, Infinity]) {
      assert.equal(pool.activate(index), null);
      pool.prepare(index);
    }
    assert.equal(created.length, 2);
    assert.equal(pool.currentIndex, 0);
    assert.equal(created[1].src, '/two.mp3');
  });

  it('does not retry a failed speculative request on every progress event', () => {
    const { pool, created } = setup();
    pool.activate(0);
    pool.prepare(1);
    created[1].error = { code: 2 } as MediaError;
    pool.prepare(1);
    pool.prepare(1);
    assert.equal(created.length, 2);
    assert.equal(created[1].loadCalls, 1);
  });

  it('creates a fresh request when an explicitly selected prepared track has failed', () => {
    const { pool, created } = setup();
    pool.activate(0);
    pool.prepare(1);
    created[1].error = { code: 2 } as MediaError;
    pool.activate(1);
    assert.equal(created.length, 3);
    assert.equal(created[1].src, '');
    assert.equal(created[2].src, '/two.mp3');
    assert.equal(pool.currentAudio, created[2].element);
  });

  it('can stop speculative work alone when the current track starts buffering', () => {
    const { pool, created } = setup();
    pool.activate(0);
    pool.prepare(1);
    pool.clearPrepared();
    pool.clearPrepared();
    assert.equal(created[1].disconnectCalls, 1);
    assert.equal(created[1].src, '');
    assert.equal(created[0].src, '/one.mp3');
    assert.equal(created[0].loadCalls, 1);
  });

  it('disposes idempotently, removing listeners before pause and source reset', () => {
    const { pool, created } = setup();
    pool.activate(0);
    pool.prepare(1);
    pool.dispose();
    pool.dispose();
    for (const audio of created) {
      assert.deepEqual(audio.events, ['disconnect', 'pause']);
      assert.equal(audio.src, '');
      assert.equal(audio.loadCalls, 2);
      assert.equal(audio.disconnectCalls, 1);
    }
    assert.equal(pool.currentAudio, null);
    assert.equal(pool.currentIndex, -1);
  });
});

describe('speculative preload policy', () => {
  it('disables downloads on data-saving and slow connections', () => {
    assert.equal(canPreloadAudio({ saveData: true, effectiveType: '4g' }), false);
    for (const effectiveType of ['slow-2g', '2g', '3g']) {
      assert.equal(canPreloadAudio({ effectiveType }), false);
    }
  });

  it('permits preloading on fast connections and browsers without the network API', () => {
    assert.equal(canPreloadAudio({ effectiveType: '4g', saveData: false }), true);
    assert.equal(canPreloadAudio(), true);
  });
});

describe('native buffered ranges', () => {
  it('counts only contiguous audio ahead of the current playhead', () => {
    const audio = new FakeAudio();
    audio.buffered = ranges([0, 25], [60, 100]);
    audio.currentTime = 10;
    assert.equal(getBufferedAhead(audio.element), 15);
    audio.currentTime = 40;
    assert.equal(getBufferedAhead(audio.element), 0);
    audio.currentTime = 65;
    assert.equal(getBufferedAhead(audio.element), 35);
  });

  it('does not show a distant cached tail as a fully buffered track', () => {
    const audio = new FakeAudio();
    audio.duration = 100;
    audio.buffered = ranges([0, 25], [60, 100]);
    assert.equal(getBufferedPercent(audio.element), 25);
    audio.currentTime = 40;
    assert.equal(getBufferedPercent(audio.element), 0);
    audio.currentTime = 70;
    assert.equal(getBufferedPercent(audio.element), 100);
  });

  it('handles unknown durations, empty buffers and rounding beyond the duration', () => {
    const audio = new FakeAudio();
    assert.equal(getBufferedAhead(audio.element), 0);
    assert.equal(getBufferedPercent(audio.element), 0);
    audio.buffered = ranges([0, 100.1]);
    for (const duration of [NaN, Infinity, 0, -1]) {
      audio.duration = duration;
      assert.equal(getBufferedPercent(audio.element), 0);
    }
    audio.duration = 100;
    assert.equal(getBufferedPercent(audio.element), 100);
  });
});
