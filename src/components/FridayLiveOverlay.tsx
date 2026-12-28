import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronDown,
  ExternalLink,
  ImagePlus,
  Mail,
  Mic,
  MicOff,
  MoreHorizontal,
  Pause,
  Phone,
  Play,
  Plus,
  RefreshCw,
  ScanLine,
  Send,
  Video,
  VideoOff,
  Volume2,
  X,
  MessageSquare,
  Globe,
  Check,
} from 'lucide-react';
import { safeExternalUrl } from '../lib/safeUrl';
import {
  SmartContact,
  DeviceAction,
  SUPPORTED_LANGUAGES,
  GroundingSource,
  scanChatImageAttachment,
  ChatImageVisualScan,
} from '../data/fridayData';
import { launchAppRedirect } from '../lib/appAutoLauncher';
import {
  launchCustomOsApp,
  matchCustomOsAppCommand,
  type CustomOsApp,
} from '../lib/customOsApps';
import {
  matchRoutineCommand,
  type FridayRoutine,
} from '../lib/routinesStore';
import {
  parseNaturalExpense,
  type ExpenseEntry,
} from '../lib/expensesStore';
import {
  parseQuickNoteCommand,
  type QuickNote,
} from '../lib/quickNotesStore';
import { ArcReactorLogo } from './ArcReactorLogo';

const HUMAN_VOICE_OPTIONS = [
  { id: 'Kore', label: 'Kore' },
  { id: 'Zephyr', label: 'Zephyr' },
  { id: 'Puck', label: 'Puck' },
  { id: 'Charon', label: 'Charon' },
  { id: 'Fenrir', label: 'Fenrir' },
] as const;

export interface DetectedLiveObjectInfo {
  name: string;
  category: string;
  instantSummary: string;
  facts: string[];
  visibleText: string;
  snapshotDataUrl?: string;
  visualScan?: ChatImageVisualScan;
}

interface FridayLiveOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  userName?: string;
  contacts: SmartContact[];
  language: string;
  onLanguageChange: (lang: string) => void;
  onLogLiveTurn: (
    userVoiceText: string,
    spokenReply: string,
    detailedArtifact: string,
    consultedAgents: string[],
    deviceAction?: DeviceAction,
    sources?: GroundingSource[]
  ) => void;
  customApps?: CustomOsApp[];
  routines?: FridayRoutine[];
  onRunRoutine?: (routine: FridayRoutine) => void;
  onAddExpense?: (entry: Omit<ExpenseEntry, 'id' | 'createdAt'>) => void;
  onAddQuickNote?: (note: Omit<QuickNote, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

type LiveState = 'listening' | 'thinking' | 'speaking' | 'paused';

const PERSONALITY_MODES = [
  { id: 'Warm & Caring Friend', label: 'Warm' },
  { id: 'Playful & Witty Bestie', label: 'Playful' },
  { id: 'Empathetic Listener', label: 'Calm' },
  { id: 'Curious Companion', label: 'Curious' },
];

export const FridayLiveOverlay: React.FC<FridayLiveOverlayProps> = ({
  isOpen,
  onClose,
  userName = '',
  contacts,
  language,
  onLanguageChange,
  onLogLiveTurn,
  customApps = [],
  routines = [],
  onRunRoutine,
  onAddExpense,
  onAddQuickNote,
}) => {
  const [liveState, setLiveState] = useState<LiveState>('listening');
  const [isMuted, setIsMuted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [spokenResponse, setSpokenResponse] = useState('');
  const [personalityMood, setPersonalityMood] = useState<string>('Warm & Caring Friend');
  const [pendingAction, setPendingAction] = useState<DeviceAction | null>(null);
  const [groundingSources, setGroundingSources] = useState<GroundingSource[]>([]);
  const [history, setHistory] = useState<Array<{ role: 'user' | 'model'; text: string }>>([]);
  const [callSeconds, setCallSeconds] = useState<number>(0);

  // Voice & prosody (neural human voice by default with instant browser fallback)
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [humanVoiceEnabled, setHumanVoiceEnabled] = useState<boolean>(true);
  const [neuralVoice, setNeuralVoice] = useState<string>(() => {
    try {
      return window.localStorage.getItem('friday_live_neural_voice_v1') || 'Kore';
    } catch {
      return 'Kore';
    }
  });
  const [ttsSpeed, setTtsSpeed] = useState<number>(1.0);
  const [isTtsSpeaking, setIsTtsSpeaking] = useState(false);

  // Clean minimalist popovers (keeps the main stage serene)
  const [showActivity, setShowActivity] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);

  // Camera & input
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacingMode, setCameraFacingMode] = useState<'environment' | 'user'>('environment');
  const [autoScanCamera, setAutoScanCamera] = useState(true);
  const [isScanningObject, setIsScanningObject] = useState(false);
  const [detectedObject, setDetectedObject] = useState<DetectedLiveObjectInfo | null>(null);
  const [cameraStatusNote, setCameraStatusNote] = useState<string>('');

  const [searchEnabled, setSearchEnabled] = useState(true);
  const [readAloudMode, setReadAloudMode] = useState(false);
  const [manualQuery, setManualQuery] = useState('');
  const [audioBlocked, setAudioBlocked] = useState(false);

  const recognitionRef = useRef<any>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const neuralAudioRef = useRef<HTMLAudioElement | null>(null);
  const neuralAudioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const speakWatchdogRef = useRef<number | null>(null);
  const restartRecTimerRef = useRef<number | null>(null);
  const interimFlushTimerRef = useRef<number | null>(null);
  const latestInterimRef = useRef('');
  const isSubmittingSpeechRef = useRef(false);
  const isMountedRef = useRef(true);
  const liveStateRef = useRef<LiveState>('listening');
  const isPausedRef = useRef(false);
  const isMutedRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hasGreetedOnOpenRef = useRef<boolean>(false);
  const handleProcessVoiceTurnRef = useRef<
    (
      text: string,
      customSnapshot?: {
        base64: string;
        dataUrl?: string;
        visualScan?: ChatImageVisualScan;
        labelHint?: string;
      }
    ) => Promise<void>
  >(async () => {});

  useEffect(() => {
    liveStateRef.current = liveState;
  }, [liveState]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const mapLanguageToBCP47 = (lang: string): string => {
    if (lang.includes('Hindi')) return 'hi-IN';
    if (lang.includes('Spanish')) return 'es-ES';
    if (lang.includes('French')) return 'fr-FR';
    if (lang.includes('German')) return 'de-DE';
    if (lang.includes('Tamil')) return 'ta-IN';
    if (lang.includes('Telugu')) return 'te-IN';
    if (lang.includes('Bengali')) return 'bn-IN';
    if (lang.includes('Marathi')) return 'mr-IN';
    if (lang.includes('Japanese')) return 'ja-JP';
    return 'en-US';
  };

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        const seen = new Set<string>();
        const uniqueVoices = voices.filter((v) => {
          const key = `${v.voiceURI || ''}::${v.name || ''}::${v.lang || ''}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setAvailableVoices(uniqueVoices);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, []);

  useEffect(() => {
    if (!isOpen) {
      if (speakTimerRef.current) window.clearTimeout(speakTimerRef.current);
      if (speakWatchdogRef.current) window.clearTimeout(speakWatchdogRef.current);
      if (restartRecTimerRef.current) window.clearTimeout(restartRecTimerRef.current);
      if (interimFlushTimerRef.current) window.clearTimeout(interimFlushTimerRef.current);
      utteranceRef.current = null;
      latestInterimRef.current = '';
      isSubmittingSpeechRef.current = false;
      setCallSeconds(0);
      setShowActivity(false);
      setShowMoreMenu(false);
      setShowPlusMenu(false);
      setTranscript('');
      setSpokenResponse('');
      setAudioBlocked(false);
      hasGreetedOnOpenRef.current = false;
      return;
    }
    const timer = setInterval(() => {
      if (!isPausedRef.current) setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  const formatCallDuration = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const captureCameraFrameWithScan = useCallback(async (): Promise<{
    base64: string;
    dataUrl: string;
    visualScan?: ChatImageVisualScan;
  } | null> => {
    if (!videoRef.current) return null;
    try {
      const video = videoRef.current;
      if (video.videoWidth === 0 || video.videoHeight === 0) return null;
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = Math.max(288, Math.round((video.videoHeight / video.videoWidth) * 512));
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      const base64 = dataUrl.split(',')[1];
      if (!base64) return null;
      const scanned = await scanChatImageAttachment(dataUrl, 'live-camera-object.jpg');
      return { base64: scanned.resizedBase64 || base64, dataUrl, visualScan: scanned.visualScan };
    } catch {
      return null;
    }
  }, []);

  const clearSpeechTimers = useCallback(() => {
    if (speakTimerRef.current) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    if (speakWatchdogRef.current) {
      window.clearTimeout(speakWatchdogRef.current);
      speakWatchdogRef.current = null;
    }
    if (restartRecTimerRef.current) {
      window.clearTimeout(restartRecTimerRef.current);
      restartRecTimerRef.current = null;
    }
    if (ttsAbortRef.current) {
      try {
        ttsAbortRef.current.abort();
      } catch {}
      ttsAbortRef.current = null;
    }
    if (neuralAudioRef.current) {
      try {
        neuralAudioRef.current.pause();
        neuralAudioRef.current.src = '';
      } catch {}
      neuralAudioRef.current = null;
    }
    if (neuralAudioUrlRef.current) {
      try {
        URL.revokeObjectURL(neuralAudioUrlRef.current);
      } catch {}
      neuralAudioUrlRef.current = null;
    }
  }, []);

  const pickNaturalVoice = useCallback(
    (targetLang: string): SpeechSynthesisVoice | undefined => {
      if (!('speechSynthesis' in window)) return undefined;
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) return undefined;
      if (selectedVoiceURI) {
        const explicit = voices.find((v) => v.voiceURI === selectedVoiceURI);
        if (explicit) return explicit;
      }
      const langPrefix = targetLang.split('-')[0].toLowerCase();
      const langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
      const pool = langVoices.length > 0 ? langVoices : voices;
      // Prefer local OS voices first — cloud/online voices often fail silently inside mobile iframes
      const localPool = pool.filter((v) => v.localService);
      const preferredPool = localPool.length > 0 ? localPool : pool;
      const naturalFemaleRegex =
        /(aria|jenny|sonia|natasha|samantha|victoria|karen|moira|tessa|serena|veena|lekha|kalpana|heera|swara|neerja|google uk english female|google us english|google हिन्दी|female|woman|girl)/i;
      return (
        preferredPool.find((v) => naturalFemaleRegex.test(v.name)) ||
        preferredPool.find((v) => !/\b(male|david|mark|guy|daniel|james|rishi)\b/i.test(v.name)) ||
        preferredPool[0]
      );
    },
    [selectedVoiceURI]
  );

  const speakResponse = useCallback(
    (text: string, customRate?: number, useDefaultVoice = false) => {
      clearSpeechTimers();
      if (!('speechSynthesis' in window)) {
        setLiveState('listening');
        setIsTtsSpeaking(false);
        return;
      }
      const cleanText = text.replace(/[*#_`~]/g, '').trim();
      if (!cleanText) {
        setLiveState('listening');
        setIsTtsSpeaking(false);
        return;
      }

      // Stop mic before TTS so Android Chrome releases audio focus to the speaker
      try {
        recognitionRef.current?.abort();
      } catch {}
      try {
        recognitionRef.current?.stop();
      } catch {}

      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch {}

      setAudioBlocked(false);

      const launchUtterance = () => {
        if (!isMountedRef.current || isPausedRef.current) return;
        const utterance = new SpeechSynthesisUtterance(cleanText);
        const targetLang = mapLanguageToBCP47(language);
        utterance.lang = targetLang;
        utterance.rate = customRate || ttsSpeed || 1.0;
        utterance.pitch = 1.02;
        utterance.volume = 1.0;

        if (!useDefaultVoice) {
          const voice = pickNaturalVoice(targetLang);
          if (voice) utterance.voice = voice;
        }

        let started = false;
        let finished = false;

        const finishToListening = (shouldRestartMic: boolean) => {
          if (finished) return;
          finished = true;
          clearSpeechTimers();
          utteranceRef.current = null;
          if (!isMountedRef.current) return;
          setIsTtsSpeaking(false);
          if (!isPausedRef.current) {
            setLiveState('listening');
            if (shouldRestartMic && !isMutedRef.current) {
              restartRecTimerRef.current = window.setTimeout(() => {
                if (
                  isMountedRef.current &&
                  !isPausedRef.current &&
                  !isMutedRef.current &&
                  liveStateRef.current === 'listening'
                ) {
                  try {
                    recognitionRef.current?.start();
                  } catch {}
                }
              }, 160);
            }
          }
        };

        utterance.onstart = () => {
          started = true;
          if (speakWatchdogRef.current) {
            window.clearTimeout(speakWatchdogRef.current);
            speakWatchdogRef.current = null;
          }
          if (!isMountedRef.current) return;
          setAudioBlocked(false);
          setLiveState('speaking');
          setIsTtsSpeaking(true);
        };

        utterance.onend = () => {
          if (!isMountedRef.current) return;
          setTranscript('');
          finishToListening(true);
        };

        utterance.onerror = (ev) => {
          if (finished) return;
          // If custom voice failed, retry once with the OS default voice
          if (!useDefaultVoice && ev?.error !== 'canceled' && ev?.error !== 'interrupted') {
            finished = true;
            clearSpeechTimers();
            speakResponse(cleanText, customRate, true);
            return;
          }
          if (ev?.error === 'not-allowed') {
            setAudioBlocked(true);
          }
          finishToListening(true);
        };

        // Keep strong ref so Chromium/WebKit doesn't garbage-collect mid-speech
        utteranceRef.current = utterance;

        // Watchdog: if onstart doesn't fire within 1.4s, retry with OS default voice or show Tap to hear
        speakWatchdogRef.current = window.setTimeout(() => {
          if (started || finished || !isMountedRef.current || isPausedRef.current) return;
          if (!useDefaultVoice) {
            finished = true;
            speakResponse(cleanText, customRate, true);
          } else {
            setAudioBlocked(true);
            finishToListening(true);
          }
        }, 1400);

        try {
          window.speechSynthesis.resume();
          window.speechSynthesis.speak(utterance);
        } catch {
          setAudioBlocked(true);
          finishToListening(true);
        }
      };

      const restartListeningSoon = () => {
        if (!isMountedRef.current) return;
        setIsTtsSpeaking(false);
        if (!isPausedRef.current) {
          setLiveState('listening');
          if (!isMutedRef.current) {
            restartRecTimerRef.current = window.setTimeout(() => {
              if (
                isMountedRef.current &&
                !isPausedRef.current &&
                !isMutedRef.current &&
                liveStateRef.current === 'listening'
              ) {
                try {
                  recognitionRef.current?.start();
                } catch {}
              }
            }, 160);
          }
        }
      };

      // Try real human-like Gemini neural TTS first unless forced to OS default voice
      if (humanVoiceEnabled && !useDefaultVoice) {
        const controller = new AbortController();
        ttsAbortRef.current = controller;
        void (async () => {
          try {
            const res = await fetch('/api/friday/tts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: cleanText,
                voice: neuralVoice,
                personalityMood,
                language,
              }),
              signal: controller.signal,
            });
            if (!res.ok) throw new Error('tts fallback');
            const payload = await res.json();
            if (!payload?.audioBase64 || controller.signal.aborted || !isMountedRef.current || isPausedRef.current) {
              throw new Error('tts cancelled');
            }
            const binary = atob(payload.audioBase64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i);
            }
            const blob = new Blob([bytes], { type: payload.mimeType || 'audio/wav' });
            const url = URL.createObjectURL(blob);
            neuralAudioUrlRef.current = url;
            const audio = new Audio(url);
            audio.playbackRate = customRate || ttsSpeed || 1.0;
            neuralAudioRef.current = audio;
            audio.onplay = () => {
              if (!isMountedRef.current) return;
              setAudioBlocked(false);
              setLiveState('speaking');
              setIsTtsSpeaking(true);
            };
            audio.onended = () => {
              if (!isMountedRef.current) return;
              setTranscript('');
              clearSpeechTimers();
              restartListeningSoon();
            };
            audio.onerror = () => {
              clearSpeechTimers();
              if (!controller.signal.aborted && isMountedRef.current && !isPausedRef.current) {
                speakTimerRef.current = window.setTimeout(launchUtterance, 40);
              }
            };
            await audio.play();
          } catch (err: any) {
            if (err?.name === 'AbortError' || controller.signal.aborted) return;
            if (!isMountedRef.current || isPausedRef.current) return;
            // Smooth fallback to browser voice if neural TTS is unavailable
            speakTimerRef.current = window.setTimeout(launchUtterance, 40);
          }
        })();
        return;
      }

      // Small delay after cancel() prevents Chromium/Android from dropping the new utterance
      speakTimerRef.current = window.setTimeout(launchUtterance, 95);
    },
    [clearSpeechTimers, humanVoiceEnabled, language, neuralVoice, personalityMood, ttsSpeed, pickNaturalVoice]
  );

  useEffect(() => {
    if (isOpen && !hasGreetedOnOpenRef.current) {
      hasGreetedOnOpenRef.current = true;
      setLiveState('listening');
      const isHindi = language.toLowerCase().includes('hindi');
      const shortName = userName.trim();
      const greet = isHindi
        ? shortName
          ? `हाय ${shortName}, बोलिए मैं सुन रही हूँ।`
          : 'हाय, बोलिए मैं सुन रही हूँ।'
        : shortName
        ? `Hi ${shortName}, I'm listening.`
        : "Hi, I'm listening.";
      setSpokenResponse(greet);
      const t = window.setTimeout(() => {
        if (isMountedRef.current && isOpen && !isPausedRef.current && !isMutedRef.current) {
          speakResponse(greet);
        }
      }, 220);
      return () => window.clearTimeout(t);
    }
  }, [isOpen, language, userName, speakResponse]);

  const triggerAutoDeviceProtocol = useCallback((action: DeviceAction) => {
    if (!action || action.type === 'NONE') return;
    launchAppRedirect(action);
  }, []);

  const handleProcessVoiceTurn = useCallback(
    async (
      userSpeech: string,
      customSnapshot?: {
        base64: string;
        dataUrl?: string;
        visualScan?: ChatImageVisualScan;
        labelHint?: string;
      }
    ) => {
      const trimmedSpeech = userSpeech.trim();
      const capturedFrame =
        customSnapshot || (cameraActive ? await captureCameraFrameWithScan() : null);

      if (!trimmedSpeech && !capturedFrame) return;

      // Instant hands-free local commands in Live mode (custom apps, routines, expenses, voice notes)
      if (trimmedSpeech && !capturedFrame) {
        const matchedCustomApp = matchCustomOsAppCommand(trimmedSpeech, customApps);
        if (matchedCustomApp) {
          if (matchedCustomApp.launchType === 'url') {
            const launched = launchCustomOsApp(matchedCustomApp);
            const reply = launched.launched
              ? `Sure thing, opening ${matchedCustomApp.name} for you right now.`
              : launched.error || `I couldn't open ${matchedCustomApp.name} right now.`;
            setSpokenResponse(reply);
            onLogLiveTurn(trimmedSpeech, reply, reply, ['OS Bridge']);
            speakResponse(reply);
            return;
          }
        }

        const matchedRoutine = matchRoutineCommand(trimmedSpeech, routines);
        if (matchedRoutine && onRunRoutine) {
          const reply = `Got it, starting your ${matchedRoutine.name} routine now.`;
          setSpokenResponse(reply);
          onLogLiveTurn(trimmedSpeech, reply, reply, ['Routines']);
          onRunRoutine(matchedRoutine);
          speakResponse(reply);
          return;
        }

        const parsedExpense = parseNaturalExpense(trimmedSpeech);
        if (parsedExpense && onAddExpense) {
          onAddExpense(parsedExpense);
          const reply = `Done! I logged ₹${parsedExpense.amount} for ${parsedExpense.title} under ${parsedExpense.category}.`;
          setSpokenResponse(reply);
          onLogLiveTurn(trimmedSpeech, reply, reply, ['Expenses']);
          speakResponse(reply);
          return;
        }

        const parsedNote = parseQuickNoteCommand(trimmedSpeech);
        if (parsedNote && onAddQuickNote) {
          onAddQuickNote({
            title: parsedNote.title,
            body: parsedNote.body,
            tag: parsedNote.tag,
            pinned: false,
            source: 'live',
          });
          const reply = `Saved that note for you: ${parsedNote.title}.`;
          setSpokenResponse(reply);
          onLogLiveTurn(trimmedSpeech, reply, reply, ['Quick Notes']);
          speakResponse(reply);
          return;
        }
      }

      const displayPrompt =
        trimmedSpeech || 'Look at what I am showing you on camera.';

      setLiveState('thinking');
      setPendingAction(null);
      setGroundingSources([]);
      if (capturedFrame) setIsScanningObject(true);

      try {
        recognitionRef.current?.stop();
      } catch {}

      try {
        const res = await fetch('/api/friday/live', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: trimmedSpeech,
            language,
            personalityMood,
            contacts,
            memories: [],
            history,
            imageSnapshot: capturedFrame?.base64 || null,
            visualScan: capturedFrame?.visualScan || null,
            objectLabelHint: customSnapshot?.labelHint || '',
            searchEnabled,
          }),
        });

        const data = await res.json();
        if (!res.ok || data.error) {
          throw new Error(data.error || 'Voice turn failed.');
        }

        const consulted: string[] = Array.isArray(data.consultedAgents)
          ? data.consultedAgents
          : ['CEO'];
        const reply: string =
          data.spokenResponse || "I'm listening — tell me a little more.";
        const artifact: string = data.detailedChatArtifact || reply;
        const action: DeviceAction | undefined = data.deviceAction;
        const sources: GroundingSource[] = Array.isArray(data.sources) ? data.sources : [];

        setSpokenResponse(reply);
        setGroundingSources(sources);
        setHistory((prev) => [
          ...prev.slice(-12),
          { role: 'user', text: displayPrompt },
          { role: 'model', text: reply },
        ]);

        if (capturedFrame && data.objectInfo && data.objectInfo.name) {
          setDetectedObject({
            name: data.objectInfo.name,
            category: data.objectInfo.category || 'Object',
            instantSummary: data.objectInfo.instantSummary || reply,
            facts: Array.isArray(data.objectInfo.facts) ? data.objectInfo.facts : [],
            visibleText: data.objectInfo.visibleText || '',
            snapshotDataUrl:
              capturedFrame.dataUrl || `data:image/jpeg;base64,${capturedFrame.base64}`,
            visualScan: capturedFrame.visualScan,
          });
        } else if (capturedFrame) {
          setDetectedObject({
            name:
              customSnapshot?.labelHint ||
              capturedFrame.visualScan?.sceneCategory ||
              'Camera view',
            category: capturedFrame.visualScan?.lightingMood || 'Live vision',
            instantSummary: reply,
            facts: [],
            visibleText: '',
            snapshotDataUrl:
              capturedFrame.dataUrl || `data:image/jpeg;base64,${capturedFrame.base64}`,
            visualScan: capturedFrame.visualScan,
          });
        }

        if (action && action.type !== 'NONE') {
          setPendingAction(action);
          triggerAutoDeviceProtocol(action);
        }

        onLogLiveTurn(displayPrompt, reply, artifact, consulted, action, sources);
        speakResponse(reply);
      } catch {
        const fallback = "I didn't catch that clearly — please try again.";
        setSpokenResponse(fallback);
        speakResponse(fallback);
      } finally {
        setIsScanningObject(false);
      }
    },
    [
      cameraActive,
      captureCameraFrameWithScan,
      language,
      personalityMood,
      contacts,
      history,
      searchEnabled,
      customApps,
      routines,
      onRunRoutine,
      onAddExpense,
      onAddQuickNote,
      onLogLiveTurn,
      speakResponse,
      triggerAutoDeviceProtocol,
    ]
  );

  useEffect(() => {
    handleProcessVoiceTurnRef.current = handleProcessVoiceTurn;
  }, [handleProcessVoiceTurn]);

  const handleInstantCameraObjectScan = useCallback(
    async (customPrompt?: string) => {
      if (!cameraActive) return;
      setIsScanningObject(true);
      setCameraStatusNote('Looking…');
      const captured = await captureCameraFrameWithScan();
      if (!captured) {
        setIsScanningObject(false);
        setCameraStatusNote('Camera starting — try again in a moment.');
        return;
      }
      await handleProcessVoiceTurnRef.current(
        customPrompt ||
          'Look at what I am showing on camera, tell me clearly what it is, and share helpful details.',
        captured
      );
      setCameraStatusNote('');
    },
    [cameraActive, captureCameraFrameWithScan]
  );

  const startCameraWithMode = useCallback(
    async (facing: 'environment' | 'user') => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCameraStatusNote('Opening camera…');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 360 } },
          audio: false,
        });
        streamRef.current = stream;
        setCameraFacingMode(facing);
        setCameraActive(true);
        setCameraStatusNote('');
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        setCameraActive(true);
        setCameraStatusNote('Camera access unavailable — tap + to upload a photo instead.');
      }
    },
    []
  );

  const toggleCamera = async () => {
    setShowPlusMenu(false);
    if (cameraActive) {
      stopCameraStream();
      setDetectedObject(null);
      setCameraStatusNote('');
      return;
    }
    await startCameraWithMode(cameraFacingMode);
  };

  const handleFlipCamera = async () => {
    const nextFacing = cameraFacingMode === 'environment' ? 'user' : 'environment';
    await startCameraWithMode(nextFacing);
  };

  useEffect(() => {
    if (!isOpen || !cameraActive || !autoScanCamera || !streamRef.current) return;
    const interval = setInterval(() => {
      if (
        liveStateRef.current === 'listening' &&
        !isPausedRef.current &&
        !isScanningObject &&
        videoRef.current &&
        videoRef.current.videoWidth > 0
      ) {
        void handleInstantCameraObjectScan();
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [isOpen, cameraActive, autoScanCamera, isScanningObject, handleInstantCameraObjectScan]);

  const handleObjectPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setShowPlusMenu(false);
    setCameraActive(true);
    setIsScanningObject(true);
    setCameraStatusNote('Analyzing photo…');

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
      if (!base64) {
        setIsScanningObject(false);
        return;
      }
      const scanned = await scanChatImageAttachment(dataUrl, file.name);
      const cleanName = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ');
      setDetectedObject({
        name: cleanName || scanned.visualScan.sceneCategory || 'Photo',
        category: scanned.visualScan.sceneCategory || 'Photo',
        instantSummary: 'Looking closely…',
        facts: [],
        visibleText: '',
        snapshotDataUrl: dataUrl,
        visualScan: scanned.visualScan,
      });

      await handleProcessVoiceTurnRef.current(
        `Look at this photo (${cleanName}) and explain clearly what you see.`,
        {
          base64: scanned.resizedBase64 || base64,
          dataUrl,
          visualScan: scanned.visualScan,
          labelHint: cleanName,
        }
      );
      setCameraStatusNote('');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  useEffect(() => {
    if (videoRef.current && streamRef.current && cameraActive) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  // Continuous Speech-to-Text (STT)
  useEffect(() => {
    isMountedRef.current = true;
    if (!isOpen) {
      clearSpeechTimers();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      try {
        recognitionRef.current?.stop();
      } catch {}
      stopCameraStream();
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = mapLanguageToBCP47(language);

      const flushSpeech = (rawText: string) => {
        const cleaned = rawText.trim();
        if (!cleaned || isSubmittingSpeechRef.current) return;
        if (interimFlushTimerRef.current) {
          window.clearTimeout(interimFlushTimerRef.current);
          interimFlushTimerRef.current = null;
        }
        latestInterimRef.current = '';
        isSubmittingSpeechRef.current = true;
        setTranscript(cleaned);
        void handleProcessVoiceTurnRef.current(cleaned).finally(() => {
          isSubmittingSpeechRef.current = false;
        });
      };

      rec.onresult = (event: any) => {
        if (isPausedRef.current || isMutedRef.current) return;
        let interim = '';
        let finalSpeech = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalSpeech += piece;
          } else {
            interim += piece;
          }
        }

        if (interim.trim()) {
          if (liveStateRef.current === 'speaking') {
            clearSpeechTimers();
            utteranceRef.current = null;
            try {
              window.speechSynthesis?.cancel();
            } catch {}
            setIsTtsSpeaking(false);
            setLiveState('listening');
          }
          latestInterimRef.current = interim.trim();
          setTranscript(interim.trim());
          // Android Chrome often leaves speech in interim without firing isFinal — flush after 1.5s pause
          if (interimFlushTimerRef.current) window.clearTimeout(interimFlushTimerRef.current);
          interimFlushTimerRef.current = window.setTimeout(() => {
            if (
              isMountedRef.current &&
              !isPausedRef.current &&
              !isMutedRef.current &&
              liveStateRef.current === 'listening' &&
              latestInterimRef.current
            ) {
              flushSpeech(latestInterimRef.current);
            }
          }, 1500);
        }

        if (finalSpeech.trim()) {
          flushSpeech(finalSpeech);
        }
      };

      rec.onerror = () => {};

      rec.onend = () => {
        if (
          isMountedRef.current &&
          isOpen &&
          !isPausedRef.current &&
          !isMutedRef.current &&
          liveStateRef.current === 'listening' &&
          latestInterimRef.current
        ) {
          flushSpeech(latestInterimRef.current);
          return;
        }
        if (
          isMountedRef.current &&
          isOpen &&
          !isPausedRef.current &&
          !isMutedRef.current &&
          liveStateRef.current === 'listening' &&
          !utteranceRef.current
        ) {
          try {
            rec.start();
          } catch {}
        }
      };

      recognitionRef.current = rec;
      if (!isPaused && !isMuted) {
        try {
          rec.start();
        } catch {}
      }
    }

    return () => {
      isMountedRef.current = false;
      if (interimFlushTimerRef.current) window.clearTimeout(interimFlushTimerRef.current);
      try {
        recognitionRef.current?.stop();
      } catch {}
    };
  }, [isOpen, language, isPaused, isMuted, stopCameraStream, clearSpeechTimers]);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (next) {
      try {
        recognitionRef.current?.stop();
      } catch {}
    } else if (!isPaused && liveState === 'listening') {
      try {
        recognitionRef.current?.start();
      } catch {}
    }
  };

  const togglePause = () => {
    const next = !isPaused;
    setIsPaused(next);
    setShowPlusMenu(false);
    setShowMoreMenu(false);
    if (next) {
      clearSpeechTimers();
      utteranceRef.current = null;
      setLiveState('paused');
      try {
        window.speechSynthesis?.cancel();
      } catch {}
      setIsTtsSpeaking(false);
      try {
        recognitionRef.current?.abort();
      } catch {}
      try {
        recognitionRef.current?.stop();
      } catch {}
    } else {
      setLiveState('listening');
      if (!isMuted) {
        try {
          recognitionRef.current?.start();
        } catch {}
      }
    }
  };

  const handleInterruptSpeech = () => {
    if (liveState === 'speaking' || isTtsSpeaking) {
      clearSpeechTimers();
      utteranceRef.current = null;
      try {
        window.speechSynthesis?.cancel();
      } catch {}
      setIsTtsSpeaking(false);
      setLiveState('listening');
      if (!isMuted && !isPaused) {
        try {
          recognitionRef.current?.start();
        } catch {}
      }
    } else if (audioBlocked && spokenResponse) {
      speakResponse(spokenResponse, ttsSpeed, true);
    } else if (isPaused) {
      togglePause();
    } else if (isMuted) {
      toggleMute();
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = manualQuery.trim();
    if (!q) return;
    setManualQuery('');
    if (readAloudMode) {
      setSpokenResponse(q);
      speakResponse(q, ttsSpeed);
      return;
    }
    setTranscript(q);
    void handleProcessVoiceTurn(q);
  };

  if (!isOpen) return null;

  const cleanName = userName.trim();
  const stageHeading =
    liveState === 'paused'
      ? 'Paused'
      : liveState === 'thinking'
      ? 'Thinking…'
      : liveState === 'speaking'
      ? 'Speaking…'
      : isMuted
      ? 'Mic muted'
      : cleanName
      ? `The mic is yours, ${cleanName}`
      : 'The mic is yours';

  const stageSubtext =
    liveState === 'paused'
      ? 'Tap to resume conversation'
      : liveState === 'speaking' && spokenResponse
      ? spokenResponse
      : transcript
      ? `“${transcript}”`
      : spokenResponse && liveState === 'listening'
      ? spokenResponse
      : '';

  return (
    <div
      className="fixed inset-0 z-50 friday-live-bg flex flex-col justify-between px-4 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white select-none overflow-hidden"
      onClick={() => {
        if (showActivity) setShowActivity(false);
        if (showMoreMenu) setShowMoreMenu(false);
        if (showPlusMenu) setShowPlusMenu(false);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleObjectPhotoUpload}
        className="hidden"
      />

      {/* Minimal 3-Zone Top Bar (matches reference cleanly) */}
      <header className="relative z-30 flex items-center justify-between w-full max-w-2xl mx-auto h-12 shrink-0">
        {/* Left: minimal two-line minimize / back button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to chat"
          title="Back to chat"
          className="w-11 h-11 rounded-full hover:bg-white/10 text-white/90 flex items-center justify-center transition"
        >
          <svg
            className="w-5 h-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          >
            <line x1="5" y1="9" x2="19" y2="9" />
            <line x1="5" y1="15" x2="19" y2="15" />
          </svg>
        </button>

        {/* Center: Activity selector button */}
        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => {
              setShowActivity((v) => !v);
              setShowMoreMenu(false);
              setShowPlusMenu(false);
            }}
            className="px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.13] border border-white/[0.08] text-sm font-medium text-white/95 inline-flex items-center gap-1.5 transition whitespace-nowrap"
          >
            <span>Activity</span>
            <ChevronDown className="w-3.5 h-3.5 text-white/70" />
          </button>

          {showActivity && (
            <div className="absolute left-1/2 -translate-x-1/2 top-12 w-[min(calc(100vw-2rem),22rem)] max-h-[55vh] overflow-y-auto rounded-3xl bg-[#111520]/95 border border-white/10 p-4 shadow-2xl backdrop-blur-xl space-y-3 z-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-white/60 tabular-nums">
                  <span>Live transcript</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatCallDuration(callSeconds)}</span>
                </div>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHistory([])}
                    className="text-xs text-sky-400 hover:text-sky-300"
                  >
                    Clear
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <p className="text-xs text-white/50 py-4 text-center">
                  Start speaking or typing — your conversation will appear here.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {history.map((turn, idx) => (
                    <div key={idx} className="text-xs leading-relaxed">
                      <span
                        className={`font-medium mr-1.5 ${
                          turn.role === 'user' ? 'text-sky-300' : 'text-white/95'
                        }`}
                      >
                        {turn.role === 'user' ? 'You' : 'Friday'}
                      </span>
                      <span className="text-white/70">{turn.text}</span>
                    </div>
                  ))}
                </div>
              )}

              {spokenResponse && (
                <button
                  type="button"
                  onClick={() => {
                    setShowActivity(false);
                    speakResponse(spokenResponse, ttsSpeed);
                  }}
                  className="w-full py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/90 inline-flex items-center justify-center gap-1.5 transition"
                >
                  <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>Replay last answer</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Overflow options menu */}
        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => {
              setShowMoreMenu((v) => !v);
              setShowActivity(false);
              setShowPlusMenu(false);
            }}
            aria-label="Live settings"
            title="Live settings"
            className="w-11 h-11 rounded-full hover:bg-white/10 text-white/90 flex items-center justify-center transition"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {showMoreMenu && (
            <div className="absolute right-0 top-12 w-72 rounded-3xl bg-[#111520]/95 border border-white/10 p-4 shadow-2xl backdrop-blur-xl space-y-4 z-50 text-left">
              {/* Language */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-white/50">Language</div>
                <select
                  value={language}
                  onChange={(e) => onLanguageChange(e.target.value)}
                  className="w-full rounded-xl bg-white/[0.06] border border-white/10 px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code} className="bg-[#0f1320] text-white">
                      {l.label} ({l.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Voice */}
              {availableVoices.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-white/50">Voice</div>
                  <select
                    value={selectedVoiceURI}
                    onChange={(e) => setSelectedVoiceURI(e.target.value)}
                    className="w-full rounded-xl bg-white/[0.06] border border-white/10 px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                  >
                    <option value="" className="bg-[#0f1320] text-white">
                      Auto natural voice
                    </option>
                    {availableVoices.slice(0, 20).map((v, idx) => (
                      <option
                        key={`${v.voiceURI}-${idx}`}
                        value={v.voiceURI}
                        className="bg-[#0f1320] text-white"
                      >
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Tone */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-white/50">Style</div>
                <div className="grid grid-cols-4 gap-1">
                  {PERSONALITY_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPersonalityMood(m.id)}
                      className={`py-1.5 rounded-lg text-[11px] font-medium transition ${
                        personalityMood === m.id
                          ? 'bg-sky-500/25 text-sky-200'
                          : 'bg-white/[0.04] text-white/60 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Human Neural Voice Picker */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/70">Human voice</span>
                  <button
                    type="button"
                    onClick={() => setHumanVoiceEnabled((v) => !v)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition ${
                      humanVoiceEnabled
                        ? 'bg-sky-400/20 text-sky-300'
                        : 'bg-white/5 text-white/45'
                    }`}
                  >
                    {humanVoiceEnabled ? 'On' : 'Browser'}
                  </button>
                </div>
                {humanVoiceEnabled && (
                  <div className="flex flex-wrap items-center gap-1">
                    {HUMAN_VOICE_OPTIONS.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setNeuralVoice(v.id);
                          try {
                            window.localStorage.setItem('friday_live_neural_voice_v1', v.id);
                          } catch {}
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium transition ${
                          neuralVoice === v.id
                            ? 'bg-white/15 text-white'
                            : 'text-white/50 hover:text-white'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Speed */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-white/70">Speed</span>
                <div className="flex items-center gap-1">
                  {[0.9, 1.0, 1.15].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setTtsSpeed(r)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium tabular-nums transition ${
                        ttsSpeed === r
                          ? 'bg-white/15 text-white'
                          : 'text-white/50 hover:text-white'
                      }`}
                    >
                      {r}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick toggles */}
              <div className="pt-2 border-t border-white/10 space-y-1">
                <button
                  type="button"
                  onClick={() => setSearchEnabled((v) => !v)}
                  className="w-full py-2 flex items-center justify-between text-xs text-white/85 hover:text-white"
                >
                  <span className="inline-flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-sky-400" />
                    Web search
                  </span>
                  <span className={searchEnabled ? 'text-sky-400' : 'text-white/35'}>
                    {searchEnabled ? <Check className="w-4 h-4" /> : 'Off'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setReadAloudMode((v) => !v)}
                  className="w-full py-2 flex items-center justify-between text-xs text-white/85 hover:text-white"
                >
                  <span className="inline-flex items-center gap-2">
                    <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                    Read typed text aloud
                  </span>
                  <span className={readAloudMode ? 'text-sky-400' : 'text-white/35'}>
                    {readAloudMode ? <Check className="w-4 h-4" /> : 'Off'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={togglePause}
                  className="w-full py-2 flex items-center justify-between text-xs text-white/85 hover:text-white"
                >
                  <span className="inline-flex items-center gap-2">
                    {isPaused ? (
                      <Play className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Pause className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    {isPaused ? 'Resume live session' : 'Pause listening'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Serene Center Stage */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center w-full max-w-xl mx-auto px-2 min-h-0 gap-6 overflow-y-auto no-scrollbar">
        {/* Optional Live Camera Viewfinder (only when toggled on) */}
        {cameraActive && (
          <div className="w-full max-w-sm rounded-3xl overflow-hidden bg-[#0c101a]/90 border border-white/10 shadow-2xl">
            <div className="relative aspect-video bg-black flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {!streamRef.current && detectedObject?.snapshotDataUrl && (
                <img
                  src={detectedObject.snapshotDataUrl}
                  alt={detectedObject.name}
                  className="absolute inset-0 w-full h-full object-contain bg-black"
                />
              )}
              {isScanningObject && (
                <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px] flex items-center justify-center">
                  <ScanLine className="w-7 h-7 text-sky-300 animate-pulse" />
                </div>
              )}
            </div>

            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => void handleInstantCameraObjectScan()}
                disabled={isScanningObject}
                className="text-sky-300 hover:text-sky-200 font-medium inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span>{isScanningObject ? 'Scanning…' : 'Ask about view'}</span>
              </button>
              <div className="flex items-center gap-3 text-white/65">
                <button
                  type="button"
                  onClick={() => void handleFlipCamera()}
                  title="Switch camera"
                  className="hover:text-white transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setAutoScanCamera((v) => !v)}
                  className={`text-[11px] ${autoScanCamera ? 'text-sky-300' : 'text-white/40'}`}
                >
                  {autoScanCamera ? 'Auto' : 'Manual'}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleCamera()}
                  title="Close camera"
                  className="hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {cameraStatusNote && (
              <p className="px-3.5 pb-2.5 text-[11px] text-white/55">{cameraStatusNote}</p>
            )}
          </div>
        )}

        {/* Iconic Arc Reactor Emblem + Clean Headline */}
        <div className="flex flex-col items-center text-center gap-5">
          <button
            type="button"
            onClick={handleInterruptSpeech}
            aria-label={
              liveState === 'speaking'
                ? 'Tap to interrupt and speak'
                : isMuted
                ? 'Unmute microphone'
                : isPaused
                ? 'Resume conversation'
                : 'Friday live voice'
            }
            className={`rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 transition-transform duration-300 ${
              liveState === 'speaking'
                ? 'scale-110'
                : liveState === 'paused' || isMuted
                ? 'opacity-65 scale-95'
                : 'hover:scale-105 active:scale-95'
            }`}
          >
            <ArcReactorLogo
              size={cameraActive ? 54 : 68}
              glow={liveState !== 'paused' && !isMuted}
              spinning={liveState === 'thinking' || liveState === 'speaking'}
            />
          </button>

          <h1 className="text-[28px] sm:text-[34px] font-normal tracking-[-0.025em] leading-[1.2] text-white/95 [text-wrap:balance] max-w-md">
            {stageHeading}
          </h1>

          {stageSubtext && (
            <p className="text-sm sm:text-[15px] leading-relaxed text-white/65 max-w-md line-clamp-4">
              {stageSubtext}
            </p>
          )}

          {audioBlocked && spokenResponse && (
            <button
              type="button"
              onClick={() => speakResponse(spokenResponse, ttsSpeed, true)}
              className="px-3.5 py-1.5 rounded-full bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/30 text-xs font-medium text-sky-200 inline-flex items-center gap-1.5 transition"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Tap to hear voice</span>
            </button>
          )}
        </div>

        {/* Quiet inline grounding citations when present */}
        {groundingSources.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-sky-300/80 max-w-md">
            {groundingSources.slice(0, 3).map((src, idx) => (
              <a
                key={idx}
                href={safeExternalUrl(src.uri) || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-sky-200 transition truncate max-w-[160px]"
              >
                <span className="truncate">{src.title}</span>
                <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
              </a>
            ))}
          </div>
        )}

        {/* Compact Action Card (only when a live device redirect triggers) */}
        {pendingAction && pendingAction.type !== 'NONE' && (
          <div className="w-full max-w-sm rounded-2xl bg-white/[0.06] border border-white/10 p-3.5 space-y-2.5 backdrop-blur-md">
            {pendingAction.type === 'YOUTUBE' && (pendingAction.embedUrl || pendingAction.videoId) && (
              <div className="rounded-xl overflow-hidden bg-black">
                <iframe
                  title={pendingAction.videoTitle || 'YouTube'}
                  className="w-full h-40"
                  src={
                    pendingAction.embedUrl ||
                    `https://www.youtube.com/embed/${encodeURIComponent(
                      pendingAction.videoId || ''
                    )}?autoplay=1&rel=0&playsinline=1`
                  }
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => triggerAutoDeviceProtocol(pendingAction)}
              className="w-full py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-medium text-xs inline-flex items-center justify-center gap-2 transition"
            >
              {pendingAction.type === 'CALL' && <Phone className="w-3.5 h-3.5" />}
              {pendingAction.type === 'SMS' && <MessageSquare className="w-3.5 h-3.5" />}
              {pendingAction.type === 'WHATSAPP' && <Send className="w-3.5 h-3.5" />}
              {pendingAction.type === 'EMAIL' && <Mail className="w-3.5 h-3.5" />}
              {(pendingAction.type === 'YOUTUBE' ||
                pendingAction.type === 'SPOTIFY' ||
                pendingAction.type === 'OPEN_APP' ||
                pendingAction.type === 'MAPS') && <ExternalLink className="w-3.5 h-3.5" />}
              <span>
                {pendingAction.buttonLabel ||
                  `Open ${pendingAction.contactName || pendingAction.type}`}
              </span>
            </button>
          </div>
        )}
      </main>

      {/* Signature Glowing Floating Bottom Capsule Bar (faithful to reference) */}
      <div
        className="relative z-30 w-full max-w-[440px] mx-auto pt-2 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal upward + menu */}
        {showPlusMenu && (
          <div className="absolute left-0 bottom-[74px] w-56 rounded-2xl bg-[#111520]/95 border border-white/10 p-1.5 shadow-2xl backdrop-blur-xl space-y-0.5 z-50">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full px-3 py-2.5 rounded-xl hover:bg-white/[0.08] text-xs text-white/90 flex items-center gap-2.5 transition"
            >
              <ImagePlus className="w-4 h-4 text-sky-400" />
              <span>Show a photo</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPlusMenu(false);
                if (cameraActive) void handleInstantCameraObjectScan();
                else void toggleCamera();
              }}
              className="w-full px-3 py-2.5 rounded-xl hover:bg-white/[0.08] text-xs text-white/90 flex items-center gap-2.5 transition"
            >
              <ScanLine className="w-4 h-4 text-emerald-400" />
              <span>{cameraActive ? 'Scan camera now' : 'Open camera vision'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReadAloudMode((v) => !v);
                setShowPlusMenu(false);
              }}
              className="w-full px-3 py-2.5 rounded-xl hover:bg-white/[0.08] text-xs text-white/90 flex items-center justify-between transition"
            >
              <span className="inline-flex items-center gap-2.5">
                <Volume2 className="w-4 h-4 text-indigo-400" />
                <span>Read text aloud</span>
              </span>
              {readAloudMode && <Check className="w-3.5 h-3.5 text-sky-400" />}
            </button>
            <button
              type="button"
              onClick={togglePause}
              className="w-full px-3 py-2.5 rounded-xl hover:bg-white/[0.08] text-xs text-white/90 flex items-center gap-2.5 transition"
            >
              {isPaused ? (
                <Play className="w-4 h-4 text-emerald-400" />
              ) : (
                <Pause className="w-4 h-4 text-amber-400" />
              )}
              <span>{isPaused ? 'Resume listening' : 'Pause listening'}</span>
            </button>
          </div>
        )}

        <form
          onSubmit={handleManualSubmit}
          className={`h-[58px] rounded-full px-2 flex items-center gap-1 transition-shadow duration-300 friday-live-capsule-glow ${
            liveState === 'speaking' ? 'friday-live-capsule-glow-speaking' : ''
          }`}
        >
          {/* + quick actions */}
          <button
            type="button"
            onClick={() => {
              setShowPlusMenu((v) => !v);
              setShowActivity(false);
              setShowMoreMenu(false);
            }}
            aria-label="More live actions"
            title="Upload photo & actions"
            className="w-11 h-11 rounded-full hover:bg-white/10 text-white/90 flex items-center justify-center transition shrink-0"
          >
            <Plus className="w-5 h-5" strokeWidth={1.8} />
          </button>

          {/* Camera toggle */}
          <button
            type="button"
            onClick={() => void toggleCamera()}
            aria-label={cameraActive ? 'Turn off camera' : 'Turn on camera'}
            title={cameraActive ? 'Turn off camera' : 'Show Friday your camera'}
            className={`w-11 h-11 rounded-full flex items-center justify-center transition shrink-0 ${
              cameraActive
                ? 'bg-sky-400/20 text-sky-200'
                : 'hover:bg-white/10 text-white/90'
            }`}
          >
            {cameraActive ? (
              <Video className="w-5 h-5" strokeWidth={1.7} />
            ) : (
              <VideoOff className="w-5 h-5" strokeWidth={1.7} />
            )}
          </button>

          {/* Center clean input */}
          <input
            type="text"
            value={manualQuery}
            onChange={(e) => setManualQuery(e.target.value)}
            placeholder={readAloudMode ? 'Type to speak…' : 'Ask Friday'}
            aria-label={readAloudMode ? 'Type text to speak aloud' : 'Ask Friday'}
            className="flex-1 min-w-0 bg-transparent text-center text-[15px] text-white placeholder-white/50 outline-none px-1"
          />

          {/* Mic mute / Send when text entered */}
          {manualQuery.trim() ? (
            <button
              type="submit"
              aria-label="Send"
              title="Send"
              className="w-11 h-11 rounded-full bg-sky-400/25 hover:bg-sky-400/35 text-sky-100 flex items-center justify-center transition shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition shrink-0 ${
                isMuted
                  ? 'bg-amber-400/20 text-amber-200'
                  : 'hover:bg-white/10 text-white/90'
              }`}
            >
              {isMuted ? (
                <MicOff className="w-[19px] h-[19px]" strokeWidth={1.8} />
              ) : (
                <Mic className="w-[19px] h-[19px]" strokeWidth={1.8} />
              )}
            </button>
          )}

          {/* Close Live mode */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close live mode"
            title="Close"
            className="w-11 h-11 rounded-full hover:bg-white/10 text-white/90 flex items-center justify-center transition shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={1.8} />
          </button>
        </form>
      </div>
    </div>
  );
};
