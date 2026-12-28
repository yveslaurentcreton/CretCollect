import { preferences } from '../preferences';

// A short sound and a tap of the phone, so that nobody has to look at the screen while scanning.

let audio: AudioContext | undefined;

// A browser allows sound only after a touch, so this belongs in the press that opens the scan screen.
export function prepareSound(): void {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // Without sound the picture and the tap remain.
  }
}

function play(tones: { pitch: number; at: number }[]): void {
  if (audio === undefined || !preferences().hasSound) {
    return;
  }

  for (const { pitch, at } of tones) {
    const start = audio.currentTime + at;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = 'triangle';
    tone.frequency.value = pitch;
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.35, start + 0.008);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.12);
  }
}

export function signalNew(): void {
  play([{ pitch: 1_320, at: 0 }]);
  navigator.vibrate?.(35);
}

export function signalKnown(): void {
  play([
    { pitch: 660, at: 0 },
    { pitch: 494, at: 0.12 },
  ]);
  navigator.vibrate?.([25, 60, 25]);
}
