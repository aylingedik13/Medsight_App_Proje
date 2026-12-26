import { resolvePronunciation } from '@medsight/shared';

type SpeechEngine = {
  speak: (text: string, lang: string) => void;
};

function webEngine(): SpeechEngine | null {
  const host = globalThis as typeof globalThis & {
    speechSynthesis?: { speak: (utterance: unknown) => void };
    SpeechSynthesisUtterance?: new (text: string) => { lang: string; text: string };
  };
  if (!host.speechSynthesis || !host.SpeechSynthesisUtterance) {
    return null;
  }
  return {
    speak(text, lang) {
      const utterance = new host.SpeechSynthesisUtterance!(text);
      utterance.lang = lang;
      host.speechSynthesis!.speak(utterance);
    },
  };
}

export function speechEngineAvailable(): boolean {
  return webEngine() !== null;
}

export function speakOrFallback(input: {
  text: string;
  lang: string;
  speechAllowed: boolean;
}): { mode: 'speech' | 'text'; reason: 'ok' | 'denied' | 'unsupported' } {
  const plan = resolvePronunciation({
    lang: input.lang,
    speechAllowed: input.speechAllowed,
    engineAvailable: speechEngineAvailable(),
  });
  if (plan.mode === 'speech') {
    webEngine()?.speak(input.text, input.lang);
  }
  return plan;
}
