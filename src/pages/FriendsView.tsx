import { ArrowLeft, CalendarPlus, MessageSquare, Mic, PhoneCall, Users } from 'lucide-react';
import { useState } from 'react';
import { VoiceResponseService } from '../services/voiceResponseService';
import type { ActivityItem, AppView, FriendProfile } from '../types';

interface FriendsViewProps {
  friends: FriendProfile[];
  activities: ActivityItem[];
  onVoiceCallFriend: (friend: FriendProfile) => void;
  onVoiceMessageFriend: (friend: FriendProfile) => void;
  onInviteToActivity: (activityId: number, friendName: string) => Promise<void>;
  onVoicePrompt: (phrase: string) => void;
  onNavigate: (view: AppView) => void;
}

export function FriendsView({
  friends,
  activities,
  onVoiceCallFriend,
  onVoiceMessageFriend,
  onInviteToActivity,
  onVoicePrompt,
  onNavigate,
}: FriendsViewProps) {
  const [invitingFriendId, setInvitingFriendId] = useState<number | null>(null);
  const [busyInvite, setBusyInvite] = useState(false);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold font-display text-[var(--saarthi-text)]">
            Friends
          </h1>
          <p className="text-lg text-[var(--saarthi-text-muted)]">
            Stay connected with people you know and enjoy spending time with.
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

      {/* Voice Quick Banner */}
      <section className="rounded-3xl bg-[var(--saarthi-accent-soft)]/70 border border-[var(--saarthi-accent)]/30 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Users className="w-7 h-7 text-[var(--saarthi-accent)] shrink-0" aria-hidden="true" />
          <p className="text-lg font-medium text-[var(--saarthi-text)]">
            Try saying: <span className="font-bold">"Asha Ben ne call karo."</span> or{' '}
            <span className="font-bold">"Picnic ma Asha Ben ne invite karo."</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            VoiceResponseService.unlockAudio();
            onVoicePrompt('Asha Ben ne call karo.');
          }}
          className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[var(--saarthi-accent)] text-white text-base font-bold inline-flex items-center gap-2 shrink-0 hover:brightness-105"
        >
          <Mic className="w-5 h-5" aria-hidden="true" />
          <span>Try Voice Call</span>
        </button>
      </section>

      {friends.length === 0 ? (
        <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-8 text-center text-lg text-[var(--saarthi-text-muted)]">
          No friends added yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {friends.map((friend) => {
            const isOnline = friend.statusLabel.toLowerCase().includes('online');
            const isPickingActivity = invitingFriendId === friend.id;

            return (
              <article
                key={friend.id}
                className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-7 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div
                        className="w-16 h-16 rounded-2xl bg-[var(--saarthi-accent-soft)] flex items-center justify-center text-4xl shrink-0"
                        aria-hidden="true"
                      >
                        {friend.avatarEmoji}
                      </div>
                      <div className="space-y-1">
                        <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
                          {friend.name}
                        </h2>
                        <p className="text-base font-medium text-[var(--saarthi-text-muted)]">
                          Speaks: {friend.language}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-xl text-sm font-semibold whitespace-nowrap ${
                        isOnline
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-[var(--saarthi-surface-muted)] text-[var(--saarthi-text)] border border-[var(--saarthi-border)]'
                      }`}
                    >
                      {friend.statusLabel}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-base text-[var(--saarthi-text)]">
                      <span className="font-semibold">Interests:</span> {friend.interests}
                    </p>
                    {friend.notes && (
                      <p className="text-sm text-[var(--saarthi-text-muted)]">{friend.notes}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-[var(--saarthi-border)]">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        VoiceResponseService.unlockAudio();
                        onVoiceCallFriend(friend);
                      }}
                      className="min-h-[50px] px-4 py-2.5 rounded-2xl bg-[var(--saarthi-accent)] text-white text-base font-bold inline-flex items-center justify-center gap-2 hover:brightness-105"
                    >
                      <PhoneCall className="w-5 h-5" aria-hidden="true" />
                      <span>Call</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        VoiceResponseService.unlockAudio();
                        onVoiceMessageFriend(friend);
                      }}
                      className="min-h-[50px] px-4 py-2.5 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-[var(--saarthi-text)] text-base font-semibold inline-flex items-center justify-center gap-2 hover:border-[var(--saarthi-accent)]"
                    >
                      <MessageSquare className="w-5 h-5" aria-hidden="true" />
                      <span>Message</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setInvitingFriendId(isPickingActivity ? null : friend.id)
                      }
                      className="min-h-[50px] px-4 py-2.5 rounded-2xl bg-[var(--saarthi-accent-soft)] text-[var(--saarthi-accent)] text-base font-bold inline-flex items-center justify-center gap-2 hover:brightness-95"
                    >
                      <CalendarPlus className="w-5 h-5" aria-hidden="true" />
                      <span>Invite</span>
                    </button>
                  </div>

                  {isPickingActivity && (
                    <div className="p-4 rounded-2xl bg-[var(--saarthi-bg)] border border-[var(--saarthi-border)] space-y-2.5">
                      <p className="text-sm font-semibold text-[var(--saarthi-text-muted)]">
                        Invite {friend.name} to an activity:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {activities.map((act) => {
                          const alreadyInvited = act.invitedFriends.includes(friend.name);
                          return (
                            <button
                              key={act.id}
                              type="button"
                              disabled={busyInvite || alreadyInvited}
                              onClick={async () => {
                                setBusyInvite(true);
                                try {
                                  await onInviteToActivity(act.id, friend.name);
                                  setInvitingFriendId(null);
                                } finally {
                                  setBusyInvite(false);
                                }
                              }}
                              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--saarthi-border)] bg-white text-sm font-semibold text-[var(--saarthi-text)] hover:border-[var(--saarthi-accent)] disabled:opacity-50"
                            >
                              {alreadyInvited ? `✓ Invited: ${act.title}` : act.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
