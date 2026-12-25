// Offline pronunciation with the system's local text-to-speech voices (Windows speech voices).
// There is no Latin voice on most systems, so the closest local voice is used and the UI says it is an approximation.

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function localVoices(): SpeechSynthesisVoice[] {
  return speechAvailable() ? window.speechSynthesis.getVoices().filter((v) => v.localService) : [];
}

/** Prefers a Latin voice, then Italian (closest pronunciation of Latin), then any local voice. */
export function pickLatinVoice(): SpeechSynthesisVoice | null {
  const voices = localVoices();
  const by = (prefix: string) => voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  return by('la') ?? by('it') ?? voices[0] ?? null;
}

/** Removes the side tag and brackets, which should not be read aloud. */
export function speakableLatin(name: string): string {
  return name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
}

export function speakLatin(name: string): boolean {
  const voice = pickLatinVoice();
  if (!voice) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(speakableLatin(name));
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = 0.85;
  window.speechSynthesis.speak(u);
  return true;
}
