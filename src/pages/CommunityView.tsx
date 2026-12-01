import { Calendar, MapPin, Mic, Users } from 'lucide-react';
import type { CommunityEvent, CommunityProfile } from '../types';

interface CommunityViewProps {
  profiles: CommunityProfile[];
  events: CommunityEvent[];
  onPlanByVoice: () => void;
}

export function CommunityView({ profiles, events, onPlanByVoice }: CommunityViewProps) {
  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold font-display text-[var(--saarthi-text)]">
            Community & Friends
          </h1>
          <p className="text-lg text-[var(--saarthi-text-muted)]">
            Say "Sunday friends sathe picnic plan karo" to organize a meetup by voice.
          </p>
        </div>
        <button
          type="button"
          onClick={onPlanByVoice}
          className="min-h-[52px] px-6 py-3 rounded-2xl bg-[var(--saarthi-accent)] text-white text-base font-semibold inline-flex items-center gap-2.5 shrink-0"
        >
          <Mic className="w-5 h-5" aria-hidden="true" />
          <span>Plan by Voice</span>
        </button>
      </div>

      {/* Planned Gatherings */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
          Upcoming Gatherings
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 space-y-3"
            >
              <p className="text-sm font-semibold text-[var(--saarthi-accent)] capitalize">
                {ev.eventType} · {ev.status}
              </p>
              <h3 className="text-xl font-bold text-[var(--saarthi-text)]">{ev.title}</h3>
              <div className="space-y-1.5 text-base text-[var(--saarthi-text-muted)]">
                <p className="flex items-center gap-2 tabular-nums">
                  <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{ev.dateStr} · {ev.timeStr}</span>
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{ev.location}</span>
                </p>
                <p className="flex items-center gap-2 tabular-nums">
                  <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{ev.invitedCount} invited · {ev.attendees.join(', ')}</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Nearby Community */}
      <section className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8 space-y-4">
        <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
          Nearby Community
        </h2>
        <ul className="divide-y divide-[var(--saarthi-border)]">
          {profiles.map((p) => (
            <li key={p.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xl font-bold text-[var(--saarthi-text)]">{p.name}</p>
                <p className="text-base text-[var(--saarthi-text-muted)]">
                  {p.society} · {p.interests}
                </p>
              </div>
              <p className="text-base font-medium text-[var(--saarthi-accent)]">{p.availability}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
