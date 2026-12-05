import { act, cleanup, fireEvent, renderHook, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MusicPlayerProvider, GlobalMusicPlayer, useMusicPlayer, volumeLevel, type MusicTrack } from '@/components/music/MusicPlayerProvider';

vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));

const first: MusicTrack = { id: '1', artistId: 'artist', artist: 'Artist', title: 'First', audioUrl: '/first.mp3', cover: '' };
const second: MusicTrack = { ...first, id: '2', title: 'Second', audioUrl: '/second.mp3' };
const third: MusicTrack = { ...first, id: '3', title: 'Third', audioUrl: '/third.mp3' };
const tracks = [first, second, third];
function PlayerHarness() {
 const p = useMusicPlayer();
 return <><button onClick={() => p.playTrack(first, tracks)}>Start test track</button><GlobalMusicPlayer /></>;
}
function setup() {
 const hook = renderHook(() => useMusicPlayer(), { wrapper: MusicPlayerProvider });
 const audio = document.querySelector('audio');
 if (!audio) throw new Error('Audio element missing');
 Object.defineProperty(audio, 'duration', { configurable: true, value: 180 });
 Object.defineProperty(audio, 'readyState', { configurable: true, value: 4 });
 return { ...hook, audio };
}
function playMock(this: HTMLMediaElement) {
 Object.defineProperty(this, 'paused', { configurable: true, value: false });
 this.dispatchEvent(new Event('play'));
 return Promise.resolve();
}
beforeEach(() => {
 vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(playMock);
 vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLMediaElement) {
  Object.defineProperty(this, 'paused', { configurable: true, value: true });
  this.dispatchEvent(new Event('pause'));
 });
 vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(function (this: HTMLMediaElement) { this.currentTime = 0; });
});
afterEach(async () => { await act(async () => {}); cleanup(); vi.restoreAllMocks(); });

describe('Shared music player', () => {
 it('keeps the audio source and playback position when collapsed and restored', async () => {
  render(<MusicPlayerProvider><PlayerHarness /></MusicPlayerProvider>);
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Start test track' })));
  const audio = document.querySelector('audio');
  if (!audio) throw new Error('Audio missing');
  audio.currentTime = 23;
  const playCalls = vi.mocked(audio.play).mock.calls.length;
  fireEvent.click(screen.getByRole('button', { name: 'Collapse player' }));
  expect(audio.paused).toBe(false);
  expect(audio.getAttribute('src')).toBe('/first.mp3');
  fireEvent.click(screen.getByRole('button', { name: 'Expand music player' }));
  expect(audio.currentTime).toBe(23);
  expect(audio.play).toHaveBeenCalledTimes(playCalls);
 });
 it('opens volume adjustment without muting and sets the requested percentage', async () => {
  render(<MusicPlayerProvider><PlayerHarness /></MusicPlayerProvider>);
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Start test track' })));
  const audio = document.querySelector('audio');
  if (!audio) throw new Error('Audio missing');
  fireEvent.click(screen.getByRole('button', { name: 'Adjust volume' }));
  expect(audio.volume).toBe(.8);
  fireEvent.change(screen.getByRole('slider', { name: 'Volume' }), { target: { value: '35' } });
  expect(audio.volume).toBe(.35);
  expect(audio.paused).toBe(false);
  fireEvent.change(screen.getByRole('slider', { name: 'Volume' }), { target: { value: '0' } });
  expect(audio.volume).toBe(0);
 });
 it('uses three loudness bars at 100 percent', () => { expect(volumeLevel(1)).toBe(3); });
 it('uses two loudness bars above 50 and below 100 percent', () => {
  expect(volumeLevel(.51)).toBe(2); expect(volumeLevel(.9)).toBe(2); expect(volumeLevel(.99)).toBe(2);
 });
 it('uses one loudness bar for audible volume up to 50 percent', () => {
  expect(volumeLevel(.01)).toBe(1); expect(volumeLevel(.1)).toBe(1); expect(volumeLevel(.5)).toBe(1);
 });
 it('uses the muted level at zero percent', () => { expect(volumeLevel(0)).toBe(0); });
 it('reports loading until playback starts, and buffering until playback resumes', async () => {
  const { result, audio } = setup();
  Object.defineProperty(audio, 'readyState', { configurable: true, value: 2 });
  await act(async () => result.current.playTrack(first, tracks));
  expect(result.current.isLoading).toBe(true);
  Object.defineProperty(audio, 'readyState', { configurable: true, value: 4 });
  fireEvent.playing(audio);
  expect(result.current.isLoading).toBe(false);
  fireEvent.waiting(audio);
  expect(result.current.isLoading).toBe(true);
  fireEvent.playing(audio);
  expect(result.current.isLoading).toBe(false);
 });
 it('stops audio, releases the source, and clears the player when closed', async () => {
  const { result, audio } = setup();
  await act(async () => result.current.playTrack(first, tracks));
  await act(async () => result.current.close());
  expect(audio.paused).toBe(true);
  expect(audio.hasAttribute('src')).toBe(false);
  expect(result.current.currentTrack).toBeUndefined();
  expect(result.current.queue).toEqual([]);
  expect(result.current.isLoading).toBe(false);
  fireEvent.playing(audio);
  expect(result.current.isPlaying).toBe(false);
 });
 it('pauses and resumes without restarting the song', async () => {
  const { result, audio } = setup();
  await act(async () => result.current.playTrack(first));
  audio.currentTime = 25;
  await act(async () => result.current.toggle());
  expect(audio.paused).toBe(true);
  expect(result.current.isPlaying).toBe(false);
  await act(async () => result.current.toggle());
  expect(audio.paused).toBe(false);
  expect(audio.currentTime).toBe(25);
 });
 it('can cancel loading before playback starts', async () => {
  const { result, audio } = setup();
  vi.mocked(audio.play).mockImplementationOnce(() => new Promise(() => {}));
  await act(async () => result.current.playTrack(first));
  expect(result.current.isLoading).toBe(true);
  await act(async () => result.current.toggle());
  expect(result.current.isLoading).toBe(false);
  expect(audio.paused).toBe(true);
  fireEvent.waiting(audio);
  expect(result.current.isLoading).toBe(false);
 });
 it('advances in queue order, and manual next wraps at the end', async () => {
  const { result } = setup();
  await act(async () => result.current.playTrack(first, tracks));
  await act(async () => result.current.next());
  expect(result.current.currentTrack).toEqual(second);
  await act(async () => result.current.next());
  expect(result.current.currentTrack).toEqual(third);
  await act(async () => result.current.next());
  expect(result.current.currentTrack).toEqual(first);
 });
 it('previous goes back near the start, but restarts after three seconds', async () => {
  const { result, audio } = setup();
  await act(async () => result.current.playTrack(second, tracks));
  fireEvent.loadedMetadata(audio);
  audio.currentTime = 4;
  await act(async () => result.current.previous());
  expect(result.current.currentTrack).toEqual(second);
  expect(audio.currentTime).toBe(0);
  await act(async () => result.current.previous());
  expect(result.current.currentTrack).toEqual(first);
 });
 it('shuffle visits each song without immediately repeating, and previous follows playback history', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  const { result } = setup();
  await act(async () => result.current.playTrack(first, tracks));
  await act(async () => result.current.setShuffle(true));
  await act(async () => result.current.next());
  expect(result.current.currentTrack).toEqual(second);
  await act(async () => result.current.next());
  expect(result.current.currentTrack).toEqual(third);
  await act(async () => result.current.previous());
  expect(result.current.currentTrack).toEqual(second);
 });
 it('repeat replays the same song on end, and turning it off advances', async () => {
  const { result, audio } = setup();
  await act(async () => result.current.playTrack(first, tracks));
  await act(async () => result.current.setRepeat(true));
  audio.currentTime = 180;
  await act(async () => { fireEvent.ended(audio); });
  expect(result.current.currentTrack).toEqual(first);
  expect(audio.currentTime).toBe(0);
  await act(async () => result.current.setRepeat(false));
  await act(async () => { fireEvent.ended(audio); });
  expect(result.current.currentTrack).toEqual(second);
 });
 it('stops naturally at the end of the queue with repeat off', async () => {
  const { result, audio } = setup();
  await act(async () => result.current.playTrack(third, tracks));
  fireEvent.ended(audio);
  expect(result.current.currentTrack).toEqual(third);
  expect(result.current.isPlaying).toBe(false);
  expect(result.current.isLoading).toBe(false);
 });
 it('shuffle stops after all queued songs have played once', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  const { result, audio } = setup();
  await act(async () => result.current.playTrack(first, tracks));
  await act(async () => result.current.setShuffle(true));
  fireEvent.ended(audio);
  expect(result.current.currentTrack).toEqual(second);
  fireEvent.ended(audio);
  expect(result.current.currentTrack).toEqual(third);
  fireEvent.ended(audio);
  expect(result.current.currentTrack).toEqual(third);
  expect(result.current.isPlaying).toBe(false);
 });
 it('seeks within the song bounds and rejects invalid seek values', async () => {
  const { result, audio } = setup();
  await act(async () => result.current.playTrack(first));
  fireEvent.loadedMetadata(audio);
  await act(async () => result.current.seek(45));
  expect(audio.currentTime).toBe(45);
  await act(async () => result.current.seek(999));
  expect(audio.currentTime).toBe(180);
  expect(result.current.time).toBe(180);
  await act(async () => result.current.seek(-5));
  expect(audio.currentTime).toBe(0);
  await act(async () => result.current.seek(NaN));
  expect(audio.currentTime).toBe(0);
 });
 it('changes volume and supports mute and restored volume', async () => {
  const { result, audio } = setup();
  await act(async () => result.current.setVolume(.35));
  expect(audio.volume).toBe(.35);
  await act(async () => result.current.setVolume(0));
  expect(audio.volume).toBe(0);
  await act(async () => result.current.setVolume(.35));
  expect(audio.volume).toBe(.35);
  await act(async () => result.current.setVolume(2));
  expect(audio.volume).toBe(1);
 });
 it('adding to the queue does not start an idle player and appended songs play next', async () => {
  const { result } = setup();
  await act(async () => result.current.addToQueue(second));
  expect(result.current.currentTrack).toBeUndefined();
  expect(result.current.isPlaying).toBe(false);
  await act(async () => result.current.playTrack(first));
  await act(async () => result.current.addToQueue(second));
  await act(async () => result.current.next());
  expect(result.current.currentTrack).toEqual(second);
 });
 it('restarts when the same song is explicitly selected again', async () => {
  const { result, audio } = setup();
  await act(async () => result.current.playTrack(first));
  audio.currentTime = 40;
  await act(async () => result.current.playTrack(first));
  expect(audio.currentTime).toBe(0);
  expect(audio.play).toHaveBeenCalledTimes(2);
 });
 it('clears loading on unavailable audio and allows another song to start', async () => {
  const { result, audio } = setup();
  await act(async () => result.current.playTrack(first));
  fireEvent.error(audio);
  expect(result.current.error).not.toBe('');
  expect(result.current.isLoading).toBe(false);
  expect(result.current.isPlaying).toBe(false);
  await act(async () => result.current.playTrack(second));
  expect(result.current.error).toBe('');
  expect(result.current.currentTrack).toEqual(second);
 });
 it('ignores a stale playback failure after switching songs or dismissing', async () => {
  const { result, audio } = setup();
  let rejectOld: ((error: Error) => void) | undefined;
  vi.mocked(audio.play).mockImplementationOnce(() => new Promise<void>((_, reject) => { rejectOld = reject; }));
  await act(async () => result.current.playTrack(first));
  await act(async () => result.current.playTrack(second));
  await act(async () => { rejectOld?.(new Error('old song failed')); });
  expect(result.current.error).toBe('');
  expect(result.current.currentTrack).toEqual(second);
  expect(result.current.isPlaying).toBe(true);
  let rejectDismissed: ((error: Error) => void) | undefined;
  vi.mocked(audio.play).mockImplementationOnce(() => new Promise<void>((_, reject) => { rejectDismissed = reject; }));
  await act(async () => result.current.playTrack(third));
  await act(async () => result.current.close());
  await act(async () => { rejectDismissed?.(new Error('dismissed song failed')); });
  expect(result.current.error).toBe('');
  expect(result.current.currentTrack).toBeUndefined();
 });
});
