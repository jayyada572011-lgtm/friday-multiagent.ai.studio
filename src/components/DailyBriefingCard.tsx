import React, { useEffect, useState } from 'react';
import {
  AudioLines,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudRain,
  CloudSun,
  FileText,
  GraduationCap,
  MapPin,
  Moon,
  Presentation,
  Sheet,
  Sun,
  Sunrise,
  Video,
} from 'lucide-react';
import {
  getTodayIsoDate,
  isTaskCompletedToday,
  type PersonalTaskItem,
} from '../lib/tasksStore';
import type { ActiveToolModal } from './ToolModals';

interface WeatherSnapshot {
  temperatureC: number;
  label: string;
  code: number;
}

function describeWeatherCode(code: number): string {
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Cloudy';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Showers';
  if (code >= 95) return 'Storm';
  return 'Weather';
}

interface DailyBriefingCardProps {
  isNight: boolean;
  userLocation: { lat: number; lng: number } | null;
  tasks: PersonalTaskItem[];
  upcomingScheduleCount: number;
  onRequestWeatherLocation: () => void;
  onOpenTasksTab: () => void;
  onOpenSchedule: () => void;
  onOpenLive: () => void;
  onAskBriefing: () => void;
  onOpenModal: (modal: Exclude<ActiveToolModal, null>) => void;
}

export const DailyBriefingCard: React.FC<DailyBriefingCardProps> = ({
  isNight,
  userLocation,
  tasks,
  upcomingScheduleCount,
  onRequestWeatherLocation,
  onOpenTasksTab,
  onOpenSchedule,
  onOpenLive,
  onAskBriefing,
  onOpenModal,
}) => {
  // Starts collapsed for a calm, minimal home view; expands to reveal quick Workspace shortcuts
  const [expanded, setExpanded] = useState(false);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  const todayIso = getTodayIsoDate();
  const pendingCount = tasks.filter((t) => !isTaskCompletedToday(t, todayIso)).length;

  useEffect(() => {
    if (!userLocation) return;
    let cancelled = false;
    setWeatherLoading(true);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      userLocation.lat.toFixed(3)
    )}&longitude=${encodeURIComponent(
      userLocation.lng.toFixed(3)
    )}&current=temperature_2m,weather_code&timezone=auto`;
    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.current) return;
        const temp = Number(data.current.temperature_2m);
        const code = Number(data.current.weather_code ?? 0);
        if (Number.isFinite(temp)) {
          setWeather({
            temperatureC: Math.round(temp),
            code,
            label: describeWeatherCode(code),
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setWeatherLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userLocation?.lat, userLocation?.lng]);

  const WeatherIcon = !weather
    ? MapPin
    : weather.code === 0
    ? isNight
      ? Moon
      : Sun
    : weather.code >= 51
    ? CloudRain
    : weather.code <= 2
    ? CloudSun
    : Cloud;

  return (
    <section
      aria-label={isNight ? 'Night summary' : 'Morning summary'}
      className="w-full max-w-md mx-auto flex flex-col items-center gap-2.5"
    >
      {/* Minimal unboxed single-line status strip */}
      <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-[#9aa0a6]">
        {weather ? (
          <span className="inline-flex items-center gap-1 text-slate-700 dark:text-[#e3e3e3] tabular-nums whitespace-nowrap">
            <WeatherIcon
              className={`w-3.5 h-3.5 ${
                isNight ? 'text-indigo-400' : 'text-amber-500'
              }`}
            />
            <span>{weather.temperatureC}°C</span>
            <span className="text-slate-400 dark:text-[#8e918f]">{weather.label}</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={onRequestWeatherLocation}
            disabled={weatherLoading}
            className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition whitespace-nowrap"
          >
            {isNight ? (
              <Moon className="w-3.5 h-3.5 text-indigo-400" />
            ) : (
              <Sunrise className="w-3.5 h-3.5 text-amber-500" />
            )}
            <span>{weatherLoading ? 'Locating…' : 'Weather'}</span>
          </button>
        )}

        <span aria-hidden="true" className="text-slate-300 dark:text-white/20">·</span>

        <button
          type="button"
          onClick={onOpenTasksTab}
          className="hover:text-emerald-600 dark:hover:text-emerald-300 transition tabular-nums whitespace-nowrap"
        >
          {pendingCount > 0 ? `${pendingCount} pending` : 'Tasks'}
        </button>

        {upcomingScheduleCount > 0 && (
          <>
            <span aria-hidden="true" className="text-slate-300 dark:text-white/20">·</span>
            <button
              type="button"
              onClick={onOpenSchedule}
              className="hover:text-sky-600 dark:hover:text-sky-300 transition tabular-nums whitespace-nowrap"
            >
              {upcomingScheduleCount} scheduled
            </button>
          </>
        )}

        <span aria-hidden="true" className="text-slate-300 dark:text-white/20">·</span>

        <button
          type="button"
          onClick={onAskBriefing}
          className="font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 transition whitespace-nowrap"
        >
          {isNight ? 'Recap' : 'Brief me'}
        </button>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label={expanded ? 'Hide quick apps' : 'Show quick apps'}
          className="p-1 rounded-full hover:bg-slate-200/60 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition"
        >
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Expandable clean Workspace & Voice row (zero heavy borders) */}
      {expanded && (
        <div className="flex items-center justify-center flex-wrap gap-1.5 pt-0.5">
          {[
            { id: 'google-docs' as const, label: 'Docs', icon: FileText, tone: 'text-sky-600 dark:text-sky-400' },
            { id: 'google-sheets' as const, label: 'Sheets', icon: Sheet, tone: 'text-emerald-600 dark:text-emerald-400' },
            { id: 'google-slides' as const, label: 'Slides', icon: Presentation, tone: 'text-amber-600 dark:text-amber-400' },
            { id: 'google-meet' as const, label: 'Meet', icon: Video, tone: 'text-teal-600 dark:text-teal-400' },
            { id: 'google-classroom' as const, label: 'Class', icon: GraduationCap, tone: 'text-indigo-600 dark:text-indigo-400' },
          ].map((ws) => {
            const Icon = ws.icon;
            return (
              <button
                key={ws.id}
                type="button"
                onClick={() => onOpenModal(ws.id)}
                className="px-2.5 py-1.5 rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/[0.06] text-xs font-medium text-slate-700 dark:text-[#d1d5db] inline-flex items-center gap-1.5 transition whitespace-nowrap"
              >
                <Icon className={`w-3.5 h-3.5 ${ws.tone}`} />
                <span>{ws.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenLive}
            className="px-2.5 py-1.5 rounded-xl hover:bg-sky-500/10 text-xs font-medium text-sky-600 dark:text-sky-400 inline-flex items-center gap-1.5 transition whitespace-nowrap"
          >
            <AudioLines className="w-3.5 h-3.5" />
            <span>Voice</span>
          </button>
        </div>
      )}
    </section>
  );
};
