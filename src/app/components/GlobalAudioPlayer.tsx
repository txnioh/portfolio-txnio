'use client';

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { audioTracks, type AudioTrack } from '../music';
import {
  canPreloadAudio,
  getBufferedAhead,
  getBufferedPercent,
  TrackAudioPool,
  type AudioConnection,
} from '../audio/trackAudioPool';

type AudioLoadState = 'idle' | 'loading' | 'ready' | 'error';

interface GlobalAudioPlayerContextValue {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  isReady: boolean;
  loadState: AudioLoadState;
  bufferedPercent: number;
  error: string | null;
  tracks: readonly AudioTrack[];
  activeTrack: AudioTrack;
  activeTrackIndex: number;
  togglePlayback: () => void;
  seekTo: (seconds: number) => void;
  selectTrack: (index: number) => void;
}

const GlobalAudioPlayerContext = createContext<GlobalAudioPlayerContextValue | null>(null);

function allowSpeculativeAudio() {
  const connection = (navigator as Navigator & { connection?: AudioConnection }).connection;
  return document.visibilityState !== 'hidden' && canPreloadAudio(connection);
}

export function GlobalAudioPlayerProvider({ children }: { children: ReactNode }) {
  const poolRef = useRef<TrackAudioPool | null>(null);
  const playRequestRef = useRef(0);
  const [activeTrackIndex, setActiveTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loadState, setLoadState] = useState<AudioLoadState>('idle');
  const [bufferedPercent, setBufferedPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const activeTrack = audioTracks[activeTrackIndex] ?? audioTracks[0];

  const startPlayback = useCallback((audio: HTMLAudioElement) => {
    const request = ++playRequestRef.current;
    audio.preload = 'auto';
    // A failed source can be explicitly retried without resetting healthy audio.
    if (audio.error) audio.load();
    setError(null);
    setLoadState(audio.readyState >= 3 ? 'ready' : 'loading');

    // Keep play() in the user gesture; never wait for canplaythrough or fetch a
    // complete Blob before playback. Native audio progressively streams the MP3.
    void audio.play().catch((reason: unknown) => {
      if (request !== playRequestRef.current || poolRef.current?.currentAudio !== audio) return;
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      setIsPlaying(false);
      setLoadState('error');
      setError('Playback could not start. Try pressing play again.');
    });
  }, []);

  const loadTrack = useCallback((index: number, autoplay: boolean) => {
    const pool = poolRef.current;
    if (!pool || !Number.isInteger(index) || !audioTracks[index]) return;

    // Invalidate an earlier play promise before releasing its media element.
    playRequestRef.current += 1;
    const audio = pool.activate(index, autoplay || allowSpeculativeAudio() ? 'auto' : 'metadata');
    if (!audio) return;

    setActiveTrackIndex(index);
    setIsPlaying(false);
    setCurrentTime(audio.currentTime);
    setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    setBufferedPercent(getBufferedPercent(audio));
    setError(null);
    setLoadState(audio.readyState >= 3 ? 'ready' : 'loading');
    if (autoplay) startPlayback(audio);
  }, [startPlayback]);

  useEffect(() => {
    const pool = new TrackAudioPool(audioTracks.map((track) => track.src), {
      connect: (audio) => {
        const isCurrent = () => poolRef.current?.currentAudio === audio;
        const prepareNext = () => {
          if (!isCurrent() || audio.paused || audio.readyState < 3 || !allowSpeculativeAudio()) return;
          if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
          // Give the playing track priority. Only warm one next track once at
          // least 20 seconds (or all remaining audio) is contiguous and buffered.
          const remaining = Math.max(0, audio.duration - audio.currentTime);
          if (getBufferedAhead(audio) < Math.min(20, remaining)) return;
          pool.prepare((pool.currentIndex + 1) % audioTracks.length);
        };
        const updateBuffered = () => {
          if (!isCurrent()) return;
          setBufferedPercent(getBufferedPercent(audio));
          prepareNext();
        };
        const handleLoadStart = () => {
          if (!isCurrent()) return;
          setLoadState('loading');
          setError(null);
        };
        const handleLoadedMetadata = () => {
          if (!isCurrent()) return;
          setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
          setCurrentTime(audio.currentTime);
          updateBuffered();
        };
        const handleCanPlay = () => {
          if (!isCurrent()) return;
          setLoadState('ready');
          updateBuffered();
        };
        const handleTimeUpdate = () => {
          if (!isCurrent()) return;
          setCurrentTime(audio.currentTime);
          updateBuffered();
        };
        const handlePlaying = () => {
          if (!isCurrent()) return;
          setIsPlaying(true);
          setLoadState('ready');
          prepareNext();
        };
        const handlePause = () => {
          if (isCurrent()) setIsPlaying(false);
        };
        const handleWaiting = () => {
          if (!isCurrent() || audio.paused) return;
          // Speculative traffic must not compete with a buffering current track.
          if (getBufferedAhead(audio) < 5) pool.clearPrepared();
          setLoadState('loading');
        };
        const handleEnded = () => {
          if (!isCurrent()) return;
          setIsPlaying(false);
          setCurrentTime(Number.isFinite(audio.duration) ? audio.duration : 0);
        };
        const handleError = () => {
          if (!isCurrent()) return;
          setIsPlaying(false);
          setLoadState('error');
          setError('This track could not be loaded.');
        };
        const listeners: [string, EventListener][] = [
          ['loadstart', handleLoadStart],
          ['loadedmetadata', handleLoadedMetadata],
          ['durationchange', handleLoadedMetadata],
          ['canplay', handleCanPlay],
          ['progress', updateBuffered],
          ['timeupdate', handleTimeUpdate],
          ['playing', handlePlaying],
          ['pause', handlePause],
          ['waiting', handleWaiting],
          ['stalled', handleWaiting],
          ['ended', handleEnded],
          ['error', handleError],
        ];
        for (const [event, listener] of listeners) audio.addEventListener(event, listener);
        return () => {
          for (const [event, listener] of listeners) audio.removeEventListener(event, listener);
        };
      },
    });
    poolRef.current = pool;
    loadTrack(0, false);

    return () => {
      playRequestRef.current += 1;
      poolRef.current = null;
      pool.dispose();
    };
  }, [loadTrack]);

  const togglePlayback = useCallback(() => {
    const audio = poolRef.current?.currentAudio;
    if (!audio) return;
    if (audio.paused) {
      startPlayback(audio);
    } else {
      playRequestRef.current += 1;
      audio.pause();
      setIsPlaying(false);
      setLoadState(audio.readyState >= 3 ? 'ready' : 'idle');
    }
  }, [startPlayback]);

  const seekTo = useCallback((seconds: number) => {
    const audio = poolRef.current?.currentAudio;
    if (!audio || !Number.isFinite(seconds) || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.min(Math.max(seconds, 0), audio.duration);
    setCurrentTime(audio.currentTime);
  }, []);

  const selectTrack = useCallback((index: number) => {
    const pool = poolRef.current;
    if (!pool || !Number.isInteger(index) || !audioTracks[index]) return;
    if (index === pool.currentIndex && pool.currentAudio) {
      if (pool.currentAudio.paused) startPlayback(pool.currentAudio);
      return;
    }
    loadTrack(index, true);
  }, [loadTrack, startPlayback]);

  const contextValue = useMemo(() => ({
    isPlaying,
    currentTime,
    duration,
    isReady: Number.isFinite(duration) && duration > 0,
    loadState,
    bufferedPercent,
    error,
    tracks: audioTracks,
    activeTrack,
    activeTrackIndex,
    togglePlayback,
    seekTo,
    selectTrack,
  }), [
    activeTrack, activeTrackIndex, bufferedPercent, currentTime, duration, error,
    isPlaying, loadState, seekTo, selectTrack, togglePlayback,
  ]);

  return (
    <GlobalAudioPlayerContext.Provider value={contextValue}>
      {children}
    </GlobalAudioPlayerContext.Provider>
  );
}

export function useGlobalAudioPlayer() {
  const context = useContext(GlobalAudioPlayerContext);
  if (!context) throw new Error('useGlobalAudioPlayer must be used within GlobalAudioPlayerProvider');
  return context;
}
