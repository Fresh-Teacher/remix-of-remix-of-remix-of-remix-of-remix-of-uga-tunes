import { createContext, useContext, useRef, useState, useEffect, useCallback, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, ListMusic, X, Shuffle, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { MusicTrack } from '@/lib/music/types';
export type { MusicTrack };
interface Player { queue:MusicTrack[]; currentTrack:MusicTrack|undefined; isPlaying:boolean; time:number; duration:number; error:string; playTrack:(track:MusicTrack, queue?:MusicTrack[])=>void; addToQueue:(track:MusicTrack)=>void; toggle:()=>void; next:()=>void; previous:()=>void; seek:(time:number)=>void; shuffle:boolean; setShuffle:(value:boolean)=>void; repeat:boolean; setRepeat:(value:boolean)=>void; volume:number; setVolume:(value:number)=>void }
const Context=createContext<Player|null>(null);
export function useMusicPlayer() { const p=useContext(Context); if(!p) throw new Error('Player is unavailable'); return p; }
export function MusicPlayerProvider({children}:{children:ReactNode}) {
 const ref=useRef<HTMLAudioElement>(null); const [queue,setQueue]=useState<MusicTrack[]>([]); const [index,setIndex]=useState(0);
 const [isPlaying,setPlaying]=useState(false); const [time,setTime]=useState(0); const [duration,setDuration]=useState(0); const [error,setError]=useState('');
 const [volume,setVolume]=useState(.8); const [shuffle,setShuffle]=useState(false); const [repeat,setRepeat]=useState(false); const pending=useRef(false);
 const currentTrack=queue[index];
 const start=useCallback(()=> { const audio=ref.current; if(!audio) return; setError(''); void audio.play().catch((e:unknown)=>{if(e instanceof DOMException && e.name==='AbortError') return; setError('This audio is unavailable. Try another song.');setPlaying(false);}); },[]);
 const playTrack=useCallback((track:MusicTrack, list?:MusicTrack[])=>{
  const tracks=(list ?? [track]).filter(t=>t.audioUrl); const i=tracks.findIndex(t=>t.id===track.id && t.artistId===track.artistId); if(i<0)return;
  setError(''); setTime(0);setDuration(0);
  if(ref.current && currentTrack?.audioUrl===track.audioUrl) { setQueue(tracks);setIndex(i);ref.current.currentTime=0;start(); }
  else { pending.current=true;setQueue(tracks);setIndex(i); }
 },[currentTrack?.audioUrl,start]);
 const next=useCallback(()=> { if(!queue.length)return; const i=shuffle?Math.floor(Math.random()*queue.length):(index+1)%queue.length; const t=queue[i]; if(t)playTrack(t,queue); },[queue,index,shuffle,playTrack]);
 const previous=()=> { if(ref.current && ref.current.currentTime>3) {ref.current.currentTime=0;return;} const t=queue[(index-1+queue.length)%queue.length];if(t)playTrack(t,queue); };
 const toggle=()=>{if(!ref.current || !currentTrack)return; if(ref.current.paused)start();else ref.current.pause();};
 const seek=(value:number)=> {if(ref.current && Number.isFinite(value)){ref.current.currentTime=Math.max(0,Math.min(value,duration));setTime(value);} };
 useEffect(()=>{if(pending.current && currentTrack){pending.current=false;start();}},[currentTrack?.audioUrl,start]);
 useEffect(()=>{if(ref.current)ref.current.volume=volume;},[volume]);
 return <Context.Provider value={{queue,currentTrack,isPlaying,time,duration,error,playTrack,addToQueue:t=>setQueue(q=>[...q,t]),toggle,next,previous,seek,shuffle,setShuffle,repeat,setRepeat,volume,setVolume}}>{children}<audio ref={ref} src={currentTrack?.audioUrl} preload="none" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onTimeUpdate={e=>setTime(e.currentTarget.currentTime)} onLoadedMetadata={e=>setDuration(e.currentTarget.duration)} onError={()=>{setError('This audio is unavailable. Try another song.');setPlaying(false);}} onEnded={()=>{if(repeat){if(ref.current)ref.current.currentTime=0;start();}else if(index<queue.length-1 || shuffle)next();else setPlaying(false);}} /></Context.Provider>;
}
function clock(n:number){return Number.isFinite(n)?`${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2,'0')}`:'0:00';}
export function GlobalMusicPlayer() {
 const p=useMusicPlayer();const [open,setOpen]=useState(false); const [oldVolume,setOldVolume]=useState(.8);const t=p.currentTrack;
 if(!t)return null;
 return <><section className="player" aria-label="Music player"><div className="player-inner">
 <div className="flex min-w-0 items-center gap-3"><img src={t.cover} alt="" className="size-11 rounded-md object-cover" onError={e=>{e.currentTarget.style.visibility='hidden';}}/><div className="min-w-0"><Link to="/song/$artistId/$songId" params={{artistId:t.artistId,songId:t.id}} className="block truncate text-sm font-bold">{t.title}</Link><Link to="/artist/$artistId" params={{artistId:t.artistId}} className="block truncate text-xs text-muted-foreground">{t.artist}</Link>{p.error && <p role="alert" className="text-xs text-destructive">{p.error}</p>}</div></div>
 <div><div className="flex justify-center gap-1"><Button variant="ghost" size="icon" className={`hidden md:inline-flex ${p.shuffle?'text-primary':''}`} title="Shuffle" aria-label="Shuffle" aria-pressed={p.shuffle} onClick={()=>p.setShuffle(!p.shuffle)}><Shuffle/></Button><Button variant="ghost" size="icon" className="hidden md:inline-flex" aria-label="Previous song" onClick={p.previous}><SkipBack/></Button><Button size="icon" className="rounded-full" aria-label={p.isPlaying?'Pause':'Play'} onClick={p.toggle}>{p.isPlaying?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</Button><Button variant="ghost" size="icon" aria-label="Next song" onClick={p.next}><SkipForward/></Button><Button variant="ghost" size="icon" className={`hidden md:inline-flex ${p.repeat?'text-primary':''}`} title="Repeat song" aria-label="Repeat song" aria-pressed={p.repeat} onClick={()=>p.setRepeat(!p.repeat)}><Repeat/></Button></div><div className="mt-1 hidden items-center gap-3 text-[10px] text-muted-foreground md:flex"><span>{clock(p.time)}</span><input aria-label="Seek" type="range" min="0" max={Number.isFinite(p.duration)?p.duration:0} value={Math.min(p.time,p.duration)||0} step=".1" onChange={e=>p.seek(Number(e.target.value))} className="h-1 w-full"/><span>{clock(p.duration)}</span></div></div>
 <div className="player-tools flex items-center justify-end gap-2"><Button variant="ghost" size="icon" aria-label="Queue" title="Queue" onClick={()=>setOpen(!open)}><ListMusic/></Button><Button variant="ghost" size="icon" className="hidden md:inline-flex" aria-label={p.volume?'Mute':'Unmute'} onClick={()=>{if(p.volume){setOldVolume(p.volume);p.setVolume(0);}else p.setVolume(oldVolume);}}>{p.volume?<Volume2/>:<VolumeX/>}</Button><input aria-label="Volume" type="range" min="0" max="1" step=".01" value={p.volume} onChange={e=>p.setVolume(Number(e.target.value))} className="hidden h-1 w-20 md:block"/></div></div><input aria-label="Mobile seek" type="range" min="0" max={Number.isFinite(p.duration)?p.duration:0} value={Math.min(p.time,p.duration)||0} step=".1" onChange={e=>p.seek(Number(e.target.value))} className="block h-1 w-full md:hidden"/></section>
 {open && <section aria-label="Play queue" className="queue-panel fixed z-50 overflow-y-auto rounded-md border border-border bg-popover p-5"><div className="mb-3 flex justify-between"><h2 className="font-bold">Play queue</h2><Button variant="ghost" size="icon" aria-label="Close queue" onClick={()=>setOpen(false)}><X/></Button></div>{p.queue.map((song,i)=><Button key={`${song.artistId}-${song.id}-${i}`} variant="ghost" className="h-auto w-full justify-start whitespace-normal py-3 text-left" onClick={()=>p.playTrack(song,p.queue)}>{i+1}. {song.title}</Button>)}</section>}</>;
}
