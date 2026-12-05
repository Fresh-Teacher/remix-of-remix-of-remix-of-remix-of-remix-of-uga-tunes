import { createContext, useContext, useRef, useState, useEffect, useCallback, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Play, Pause, SkipBack, SkipForward, VolumeX, ListMusic, X, Shuffle, Repeat, Repeat1, LoaderCircle, ChevronDown, AudioLines } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import type { MusicTrack } from '@/lib/music/types';
export type { MusicTrack };
interface Player {
 queue: MusicTrack[]; currentTrack: MusicTrack | undefined; isPlaying: boolean; isLoading: boolean;
 time: number; duration: number; error: string;
 playTrack: (track: MusicTrack, queue?: MusicTrack[]) => void; addToQueue: (track: MusicTrack) => void;
 toggle: () => void; next: () => void; previous: () => void; seek: (time: number) => void; close: () => void;
 shuffle: boolean; setShuffle: (value: boolean) => void; repeat: boolean; setRepeat: (value: boolean) => void;
 volume: number; setVolume: (value: number) => void;
}
const Context = createContext<Player | null>(null);
export function useMusicPlayer() {
 const player = useContext(Context);
 if (!player) throw new Error('Player is unavailable');
 return player;
}
export function MusicPlayerProvider({ children }: { children: ReactNode }) {
 const ref = useRef<HTMLAudioElement>(null);
 const [queue, setQueue] = useState<MusicTrack[]>([]);
 const [index, setIndex] = useState(-1);
 const [selection, setSelection] = useState(0);
 const [isPlaying, setPlaying] = useState(false);
 const [isLoading, setLoading] = useState(false);
 const [time, setTime] = useState(0);
 const [duration, setDuration] = useState(0);
 const [error, setError] = useState('');
 const [volume, setVolumeState] = useState(.8);
 const [shuffle, setShuffleState] = useState(false);
 const [repeat, setRepeat] = useState(false);
 const wantsPlayback = useRef(false);
 const request = useRef(0);
 const history = useRef<number[]>([]);
 const shuffled = useRef(new Set<number>());
 const currentTrack = queue[index];
 const fail = useCallback(() => {
  wantsPlayback.current = false;
  setError('This audio is unavailable. Try another song.');
  setPlaying(false);
  setLoading(false);
 }, []);
 const start = useCallback(() => {
  const audio = ref.current;
  if (!audio?.getAttribute('src')) return;
  const attempt = ++request.current;
  wantsPlayback.current = true;
  setError('');
  setLoading(true);
  void audio.play().then(() => {
   if (attempt === request.current && wantsPlayback.current && audio.readyState >= 3) setLoading(false);
  }).catch((cause: unknown) => {
   if (attempt !== request.current || !wantsPlayback.current) return;
   if (cause instanceof DOMException && cause.name === 'AbortError') return;
   fail();
  });
 }, [fail]);
 const select = useCallback((tracks: MusicTrack[], selected: number) => {
  if (!tracks[selected]?.audioUrl) return;
  ++request.current;
  wantsPlayback.current = false;
  ref.current?.pause();
  wantsPlayback.current = true;
  setError(''); setTime(0); setDuration(0); setPlaying(false); setLoading(true);
  setQueue(tracks); setIndex(selected); setSelection(value => value + 1);
 }, []);
 const playTrack = useCallback((track: MusicTrack, list?: MusicTrack[]) => {
  const tracks = (list ?? [track]).filter(song => song.audioUrl);
  const selected = tracks.findIndex(song => song.id === track.id && song.artistId === track.artistId);
  if (selected < 0) return;
  history.current = [];
  shuffled.current = new Set([selected]);
  select(tracks, selected);
 }, [select]);
 const advance = (automatic = false) => {
  if (!currentTrack || !queue.length) return;
  let selected = index + 1;
  if (shuffle) {
   let candidates = queue.map((_, i) => i).filter(i => i !== index && !shuffled.current.has(i));
   if (!candidates.length) {
    if (automatic) { wantsPlayback.current = false; setPlaying(false); setLoading(false); return; }
    shuffled.current = new Set([index]);
    candidates = queue.map((_, i) => i).filter(i => i !== index);
   }
   selected = candidates[Math.floor(Math.random() * candidates.length)] ?? index;
  } else if (selected >= queue.length) {
   if (automatic) { wantsPlayback.current = false; setPlaying(false); setLoading(false); return; }
   selected = 0;
  }
  history.current.push(index);
  shuffled.current.add(selected);
  select(queue, selected);
 };
 const previous = () => {
  if (!currentTrack) return;
  if ((ref.current?.currentTime ?? 0) > 3) { seek(0); return; }
  const selected = shuffle ? (history.current.pop() ?? index) : (index - 1 + queue.length) % queue.length;
  select(queue, selected);
 };
 const toggle = () => {
  const audio = ref.current;
  if (!audio || !currentTrack) return;
  if (wantsPlayback.current || !audio.paused) {
   wantsPlayback.current = false; ++request.current;
   audio.pause(); setPlaying(false); setLoading(false);
  } else start();
 };
 const seek = (value: number) => {
  const audio = ref.current;
  if (!audio || !Number.isFinite(value) || !Number.isFinite(duration) || duration <= 0) return;
  const target = Math.max(0, Math.min(value, duration));
  audio.currentTime = target; setTime(target);
 };
 const close = () => {
  wantsPlayback.current = false; ++request.current;
  const audio = ref.current;
  if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
  setQueue([]); setIndex(-1); setPlaying(false); setLoading(false); setTime(0); setDuration(0); setError('');
  history.current = []; shuffled.current.clear();
 };
 const setShuffle = (value: boolean) => {
  history.current = []; shuffled.current = new Set([index]); setShuffleState(value);
 };
 const setVolume = (value: number) => { if (Number.isFinite(value)) setVolumeState(Math.max(0, Math.min(1, value))); };
 useEffect(() => {
  const audio = ref.current;
  if (!audio || !currentTrack || !wantsPlayback.current) return;
  audio.load(); start();
 }, [currentTrack?.audioUrl, selection, start]);
 useEffect(() => { if (ref.current) ref.current.volume = volume; }, [volume]);
 return <Context.Provider value={{ queue, currentTrack, isPlaying, isLoading, time, duration, error, playTrack,
  addToQueue: track => { if (track.audioUrl) setQueue(tracks => [...tracks, track]); },
  toggle, next: () => advance(), previous, seek, close, shuffle, setShuffle, repeat, setRepeat, volume, setVolume }}>
  {children}
  <audio ref={ref} src={currentTrack?.audioUrl} preload="none"
   onPlay={() => { if (wantsPlayback.current) setPlaying(true); }}
   onPlaying={() => { if (wantsPlayback.current) { setPlaying(true); setLoading(false); } }}
   onPause={() => setPlaying(false)}
   onWaiting={() => { if (wantsPlayback.current) setLoading(true); }}
   onSeeking={() => { if (wantsPlayback.current) setLoading(true); }}
   onSeeked={event => { if (event.currentTarget.readyState >= 3) setLoading(false); }}
   onCanPlay={event => { if (!event.currentTarget.paused) setLoading(false); }}
   onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
   onLoadedMetadata={event => { const value = event.currentTarget.duration; setDuration(Number.isFinite(value) ? value : 0); }}
   onError={() => { if (ref.current?.getAttribute('src')) fail(); }}
   onEnded={() => {
    setLoading(false);
    if (repeat) { if (ref.current) ref.current.currentTime = 0; setTime(0); start(); }
    else advance(true);
   }} />
 </Context.Provider>;
}
function clock(value: number) { return Number.isFinite(value) ? `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}` : '0:00'; }
export function volumeLevel(volume: number): 0 | 1 | 2 | 3 {
 if (volume <= 0) return 0;
 if (volume <= .5) return 1;
 return volume < 1 ? 2 : 3;
}
function VolumeIcon({ volume }: { volume: number }) {
 const level = volumeLevel(volume);
 if (!level) return <VolumeX />;
 return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
  <path d="M9 5 4 9H1v6h3l5 4Z" />
  <path d="M13 10v4" />
  {level >= 2 && <path d="M17 7v10" />}
  {level >= 3 && <path d="M21 4v16" />}
 </svg>;
}
export function GlobalMusicPlayer() {
 const p = useMusicPlayer();
 const [open, setOpen] = useState(false);
 const [collapsed, setCollapsed] = useState(false);
 const [volumeOpen, setVolumeOpen] = useState(false);
 const track = p.currentTrack;
 useEffect(() => { if (!track) { setOpen(false); setCollapsed(false); setVolumeOpen(false); } }, [track]);
 if (!track) return null;
 if (collapsed) return <Button size="icon" className="player-floating rounded-full" aria-label="Expand music player" title={`Open player: ${track.title}`} onClick={() => setCollapsed(false)}>
  {p.isLoading ? <LoaderCircle className="motion-safe:animate-spin" /> : <AudioLines />}
 </Button>;
 return <>
  <section className="player" aria-label="Music player">
   <div className="player-inner">
    <div className="player-track flex min-w-0 items-center gap-3">
     <img src={track.cover} alt="" className="size-11 shrink-0 rounded-md object-cover" onError={event => { event.currentTarget.style.visibility = 'hidden'; }} />
     <div className="min-w-0">
      <Link to="/song/$artistId/$songId" params={{ artistId: track.artistId, songId: track.id }} className="block truncate text-sm font-bold">{track.title}</Link>
      <Link to="/artist/$artistId" params={{ artistId: track.artistId }} className="block truncate text-xs text-muted-foreground">{track.artist}</Link>
      {p.isLoading && <p role="status" className="text-xs text-highlight">{p.time > 0 ? 'Buffering…' : 'Loading…'}</p>}
      {p.error && <p role="alert" className="text-xs text-destructive">{p.error}</p>}
     </div>
    </div>
    <div className="player-transport">
     <div className="flex items-center justify-center gap-2">
      <Button variant="ghost" size="icon" className={p.shuffle ? 'text-primary' : ''} title="Shuffle" aria-label="Shuffle" aria-pressed={p.shuffle} onClick={() => p.setShuffle(!p.shuffle)}><Shuffle /></Button>
      <Button variant="ghost" size="icon" title="Previous song" aria-label="Previous song" onClick={p.previous}><SkipBack /></Button>
      <Button size="icon" className="rounded-full" title={p.isPlaying || p.isLoading ? 'Pause' : 'Play'} aria-label={p.isPlaying || p.isLoading ? 'Pause' : 'Play'} onClick={p.toggle}>
       {p.isLoading ? <LoaderCircle className="motion-safe:animate-spin" /> : p.isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </Button>
      <Button variant="ghost" size="icon" title="Next song" aria-label="Next song" onClick={p.next}><SkipForward /></Button>
      <Button variant="ghost" size="icon" className={p.repeat ? 'text-primary' : ''} title={p.repeat ? 'Repeat one song: on' : 'Repeat one song: off'} aria-label="Repeat song" aria-pressed={p.repeat} onClick={() => p.setRepeat(!p.repeat)}>{p.repeat ? <Repeat1 /> : <Repeat />}</Button>
     </div>
     <div className="mt-2 flex items-center gap-3 text-[10px] text-muted-foreground">
      <span className="w-8 shrink-0 text-right">{clock(p.time)}</span>
      <input aria-label="Seek" type="range" min="0" max={p.duration} value={Math.min(p.time, p.duration) || 0} step=".1" disabled={!p.duration} onChange={event => p.seek(Number(event.target.value))} className="h-1 min-w-0 w-full" />
      <span className="w-8 shrink-0">{clock(p.duration)}</span>
     </div>
    </div>
    <div className="player-tools flex items-center justify-end gap-1">
     <Button variant="ghost" size="icon" aria-label="Queue" title="Queue" aria-expanded={open} onClick={() => setOpen(!open)}><ListMusic /></Button>
     <Popover open={volumeOpen} onOpenChange={setVolumeOpen}>
      <PopoverTrigger asChild><Button variant="ghost" size="icon" title={`Adjust volume: ${Math.round(p.volume * 100)}%`} aria-label="Adjust volume"><VolumeIcon volume={p.volume} /></Button></PopoverTrigger>
      <PopoverContent side="top" align="end" sideOffset={12} className="w-56" aria-label="Volume controls">
       <div className="mb-3 flex items-center justify-between text-sm"><label htmlFor="player-volume">Volume</label><output htmlFor="player-volume" className="text-muted-foreground">{Math.round(p.volume * 100)}%</output></div>
       <input id="player-volume" aria-label="Volume" aria-valuetext={`${Math.round(p.volume * 100)} percent`} type="range" min="0" max="100" step="1" value={Math.round(p.volume * 100)} onChange={event => p.setVolume(Number(event.target.value) / 100)} className="h-6 w-full" />
      </PopoverContent>
     </Popover>
     <Button variant="ghost" size="icon" aria-label="Collapse player" title="Collapse player" onClick={() => { setOpen(false); setVolumeOpen(false); setCollapsed(true); }}><ChevronDown /></Button>
     <Button variant="ghost" size="icon" aria-label="Close player" title="Close player" onClick={() => { setOpen(false); p.close(); }}><X /></Button>
    </div>
   </div>
  </section>
  {open && <section aria-label="Play queue" className="queue-panel fixed z-50 overflow-y-auto rounded-md border border-border bg-popover p-5">
   <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Play queue</h2><Button variant="ghost" size="icon" aria-label="Close queue" title="Close queue" onClick={() => setOpen(false)}><X /></Button></div>
   {p.queue.map((song, i) => <Button key={`${song.artistId}-${song.id}-${i}`} variant="ghost" className={`h-auto w-full justify-start whitespace-normal py-3 text-left ${song === track ? 'text-primary' : ''}`} onClick={() => p.playTrack(song, p.queue)}>{i + 1}. {song.title}</Button>)}
  </section>}
 </>;
}
