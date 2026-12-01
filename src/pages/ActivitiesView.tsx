import { ArrowLeft, Calendar, CheckCircle2, Info, MapPin, Mic, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { VoiceResponseService } from '../services/voiceResponseService';
import type { ActivityItem, AppView, FriendProfile } from '../types';

interface ActivitiesViewProps {
  activities: ActivityItem[];
  friends: FriendProfile[];
  onToggleJoin: (id: number, joined: boolean) => Promise<void>;
  onInviteFriend: (activityId: number, friendName: string) => Promise<void>;
  onVoiceCommand: (phrase: string) => void;
  onNavigate: (view: AppView) => void;
}

export function ActivitiesView({
  activities,
  friends,
  onToggleJoin,
  onInviteFriend,
  onVoiceCommand,
  onNavigate,
}: ActivitiesViewProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [invitingActivityId, setInvitingActivityId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const todayActivities = activities.filter((a) => a.category === 'today');
  const weekActivities = activities.filter((a) => a.category === 'week');

  const renderActivityCard = (activity: ActivityItem) => {
    const isExpanded = expandedId === activity.id;
    const isInviting = invitingActivityId === activity.id;
    const isBusy = busyId === activity.id;

    return (
      <article
        key={activity.id}
        className={`rounded-3xl bg-[var(--saarthi-surface)] border p-6 sm:p-7 space-y-5 transition-colors ${
          activity.joined
            ? 'border-emerald-400 bg-emerald-50/30'
            : 'border-[var(--saarthi-border)]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
                {activity.title}
              </h3>
              {activity.joined && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 text-sm font-bold">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Joined</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-base text-[var(--saarthi-text-muted)]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--saarthi-text)] tabular-nums">
                <Calendar className="w-4 h-4 text-[var(--saarthi-accent)]" aria-hidden="true" />
                {activity.dayLabel} · {activity.timeStr}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[var(--saarthi-teal)]" aria-hidden="true" />
                {activity.location}
              </span>
            </div>

            {activity.invitedFriends.length > 0 && (
              <p className="text-sm font-medium text-[var(--saarthi-teal)] inline-flex items-center gap-1.5">
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>With / Invited: {activity.invitedFriends.join(', ')}</span>
              </p>
            )}
          </div>
        </div>

        {isExpanded && (
          <div className="p-4 rounded-2xl bg-[var(--saarthi-bg)] border border-[var(--saarthi-border)] text-base text-[var(--saarthi-text)] leading-relaxed">
            {activity.description}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--saarthi-border)]">
          <button
            type="button"
            disabled={isBusy}
            onClick={async () => {
              setBusyId(activity.id);
              try {
                await onToggleJoin(activity.id, !activity.joined);
              } finally {
                setBusyId(null);
              }
            }}
            className={`min-h-[48px] px-5 py-2.5 rounded-2xl text-base font-bold transition-colors disabled:opacity-50 ${
              activity.joined
                ? 'border border-[var(--saarthi-border)] bg-white text-[var(--saarthi-text)] hover:bg-[var(--saarthi-surface-muted)]'
                : 'bg-[var(--saarthi-accent)] text-white hover:brightness-105'
            }`}
          >
            {activity.joined ? 'Leave' : 'Join'}
          </button>

          <button
            type="button"
            onClick={() => setInvitingActivityId(isInviting ? null : activity.id)}
            className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[var(--saarthi-accent-soft)] text-[var(--saarthi-accent)] text-base font-bold inline-flex items-center gap-2 hover:brightness-95"
          >
            <UserPlus className="w-5 h-5" aria-hidden="true" />
            <span>Invite Friend</span>
          </button>

          <button
            type="button"
            onClick={() => setExpandedId(isExpanded ? null : activity.id)}
            className="min-h-[48px] px-5 py-2.5 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-surface)] text-[var(--saarthi-text)] text-base font-semibold inline-flex items-center gap-2 hover:bg-[var(--saarthi-surface-muted)]"
          >
            <Info className="w-5 h-5" aria-hidden="true" />
            <span>{isExpanded ? 'Hide Details' : 'View Details'}</span>
          </button>
        </div>

        {isInviting && (
          <div className="p-4 rounded-2xl bg-[var(--saarthi-bg)] border border-[var(--saarthi-border)] space-y-2.5">
            <p className="text-sm font-semibold text-[var(--saarthi-text-muted)]">
              Choose a friend to invite to {activity.title}:
            </p>
            <div className="flex flex-wrap gap-2">
              {friends.map((f) => {
                const already = activity.invitedFriends.includes(f.name);
                return (
                  <button
                    key={f.id}
                    type="button"
                    disabled={isBusy || already}
                    onClick={async () => {
                      setBusyId(activity.id);
                      try {
                        await onInviteFriend(activity.id, f.name);
                        setInvitingActivityId(null);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--saarthi-border)] bg-white text-sm font-semibold text-[var(--saarthi-text)] hover:border-[var(--saarthi-accent)] disabled:opacity-50"
                  >
                    {f.avatarEmoji} {already ? `✓ ${f.name}` : f.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold font-display text-[var(--saarthi-text)]">
            Activities
          </h1>
          <p className="text-lg text-[var(--saarthi-text-muted)]">
            Senior-friendly walks, yoga, tea meetups, and community outings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="min-h-[48px] px-5 py-2.5 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-surface)] text-base font-semibold inline-flex items-center gap-2 hover:bg-[var(--saarthi-surface-muted)] shrink-0"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          <span>Voice Home</span>
        </button>
      </div>

      {/* Voice Command Shortcuts */}
      <section className="rounded-3xl bg-[var(--saarthi-accent-soft)]/70 border border-[var(--saarthi-accent)]/30 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg font-medium text-[var(--saarthi-text)]">
          Speak naturally: <span className="font-bold">"Kal walking che?"</span> or{' '}
          <span className="font-bold">"Yoga ma join karavo."</span>
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              VoiceResponseService.unlockAudio();
              onVoiceCommand('Kal walking che?');
            }}
            className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-white border border-[var(--saarthi-border)] text-base font-semibold text-[var(--saarthi-text)] inline-flex items-center gap-2 hover:border-[var(--saarthi-accent)]"
          >
            <Mic className="w-4 h-4 text-[var(--saarthi-accent)]" aria-hidden="true" />
            <span>"Kal walking che?"</span>
          </button>
          <button
            type="button"
            onClick={() => {
              VoiceResponseService.unlockAudio();
              onVoiceCommand('Yoga ma join karavo');
            }}
            className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-[var(--saarthi-accent)] text-white text-base font-bold inline-flex items-center gap-2 hover:brightness-105"
          >
            <Mic className="w-4 h-4" aria-hidden="true" />
            <span>"Yoga ma join karavo"</span>
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">Today</h2>
        <div className="grid grid-cols-1 gap-5">
          {todayActivities.map(renderActivityCard)}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">This Week</h2>
        <div className="grid grid-cols-1 gap-5">
          {weekActivities.map(renderActivityCard)}
        </div>
      </section>
    </div>
  );
}
