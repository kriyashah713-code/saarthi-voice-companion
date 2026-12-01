import {
  CheckCircle2,
  CreditCard,
  Gamepad2,
  HeartHandshake,
  Lock,
  MessageSquare,
  Newspaper,
  PhoneCall,
  PhoneOff,
  ShieldAlert,
  Users,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { Contact, VoiceActionResult } from '../types';

interface ActionCardProps {
  result: VoiceActionResult;
  onConfirmAction: (approved: boolean) => void;
  onSelectContact: (contact: Contact) => void;
  onSelectGameOption: (option: string) => void;
  onAuthenticateBill: (billId: number) => void;
  onEndCall: () => void;
  onReplayAudio: (text: string, lang?: import('../types').LanguageCode) => void;
  onOpenView: (
    view:
      | 'reminders'
      | 'family'
      | 'friends'
      | 'activities'
      | 'news'
      | 'games'
      | 'community'
      | 'memory'
      | 'safety'
      | 'payment-assistance'
      | 'emergency'
  ) => void;
}

export function ActionCard({
  result,
  onConfirmAction,
  onSelectContact,
  onSelectGameOption,
  onAuthenticateBill,
  onEndCall,
  onReplayAudio,
  onOpenView,
}: ActionCardProps) {
  // 1. Emergency Confirmation / Alert Card
  if (result.emergencyTriggered && result.requiresConfirmation && result.pendingConfirmation) {
    return (
      <div className="rounded-3xl bg-[var(--saarthi-danger-soft)] border-2 border-[var(--saarthi-danger)] p-6 sm:p-7 space-y-5">
        <div className="flex items-start gap-4">
          <ShieldAlert className="w-9 h-9 text-[var(--saarthi-danger)] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="text-2xl font-bold font-display text-[var(--saarthi-danger)]">
              Emergency Assistance
            </h3>
            <p className="text-lg text-[var(--saarthi-text)] leading-relaxed">
              {result.pendingConfirmation.promptText}
            </p>
            <p className="text-base text-[var(--saarthi-text-muted)]">
              {result.pendingConfirmation.summaryLabel}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onConfirmAction(true)}
            className="min-h-[56px] px-6 py-4 rounded-2xl bg-[var(--saarthi-danger)] text-white text-lg font-bold hover:opacity-95 active:scale-[0.99] transition-all"
          >
            YES — Contact
          </button>
          <button
            type="button"
            onClick={() => onConfirmAction(false)}
            className="min-h-[56px] px-6 py-4 rounded-2xl bg-white border-2 border-[var(--saarthi-border)] text-[var(--saarthi-text)] text-lg font-semibold hover:bg-[var(--saarthi-surface-muted)] transition-colors"
          >
            NO — Cancel
          </button>
        </div>
      </div>
    );
  }

  // 2. General Safety Confirmation Card (Call, Message, Payment, Reminder)
  if (result.requiresConfirmation && result.pendingConfirmation) {
    return (
      <div className="rounded-3xl bg-[var(--saarthi-accent-soft)] border border-[var(--saarthi-accent)]/30 p-6 sm:p-7 space-y-5">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[var(--saarthi-accent)]">
            Confirmation Required · {result.pendingConfirmation.summaryLabel}
          </p>
          <p className="text-xl sm:text-2xl font-semibold text-[var(--saarthi-text)] leading-snug">
            {result.pendingConfirmation.promptText}
          </p>
          {result.activeMessage && (
            <div className="p-4 rounded-2xl bg-white border border-[var(--saarthi-border)] text-lg text-[var(--saarthi-text)]">
              "{result.activeMessage.messageText}"
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onConfirmAction(true)}
            className="min-h-[56px] px-6 py-3.5 rounded-2xl bg-[var(--saarthi-accent)] text-white text-lg font-bold inline-flex items-center justify-center gap-2 hover:brightness-105 transition-all"
          >
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            <span>Yes, Continue</span>
          </button>
          <button
            type="button"
            onClick={() => onConfirmAction(false)}
            className="min-h-[56px] px-6 py-3.5 rounded-2xl bg-white border border-[var(--saarthi-border)] text-[var(--saarthi-text)] text-lg font-semibold inline-flex items-center justify-center gap-2 hover:bg-[var(--saarthi-surface-muted)] transition-colors"
          >
            <XCircle className="w-6 h-6" aria-hidden="true" />
            <span>No, Cancel</span>
          </button>
        </div>
      </div>
    );
  }

  // 3. Contact Disambiguation
  if (result.disambiguationContacts && result.disambiguationContacts.length > 1) {
    return (
      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 space-y-4">
        <h3 className="text-xl font-bold font-display text-[var(--saarthi-text)]">
          Which contact would you like?
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {result.disambiguationContacts.map((contact) => (
            <button
              key={contact.id}
              type="button"
              onClick={() => onSelectContact(contact)}
              className="min-h-[60px] p-4 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] hover:border-[var(--saarthi-accent)] text-left transition-colors"
            >
              <p className="text-lg font-bold text-[var(--saarthi-text)]">{contact.name}</p>
              <p className="text-sm text-[var(--saarthi-text-muted)]">
                {contact.relation} · <span className="tabular-nums">{contact.phone}</span>
              </p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // 4. Active Call Simulation
  if (result.activeCall) {
    return (
      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[var(--saarthi-accent-soft)] text-[var(--saarthi-accent)] flex items-center justify-center shrink-0">
              <PhoneCall className="w-7 h-7" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm text-[var(--saarthi-text-muted)]">
                {result.emergencyTriggered ? 'Emergency Call' : 'Voice Call'} · {result.activeCall.relation}
              </p>
              <h3 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
                Calling {result.activeCall.contactName}...
              </h3>
              <p className="text-base text-[var(--saarthi-text-muted)] tabular-nums">{result.activeCall.phone}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onEndCall}
            className="min-h-[52px] px-5 py-3 rounded-2xl bg-[var(--saarthi-danger)] text-white font-semibold inline-flex items-center gap-2 shrink-0"
          >
            <PhoneOff className="w-5 h-5" aria-hidden="true" />
            <span>End Call</span>
          </button>
        </div>
      </div>
    );
  }

  // 5. Active Message Sent
  if (result.activeMessage && result.activeMessage.status === 'sent') {
    return (
      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 space-y-3">
        <div className="flex items-center gap-3 text-[var(--saarthi-accent)]">
          <MessageSquare className="w-6 h-6" aria-hidden="true" />
          <span className="text-base font-semibold">Message Sent to {result.activeMessage.contactName}</span>
        </div>
        <p className="text-lg text-[var(--saarthi-text)]">"{result.activeMessage.messageText}"</p>
      </div>
    );
  }

  // 6. Payment Assistance Secure Auth Flow (No UPI PIN)
  if (result.activeBillPayment) {
    const bill = result.activeBillPayment;
    return (
      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[var(--saarthi-accent)] font-semibold">
              <CreditCard className="w-5 h-5" aria-hidden="true" />
              <span>Payment Assistance</span>
            </div>
            <h3 className="text-2xl font-bold font-display text-[var(--saarthi-text)] capitalize">
              {bill.serviceType} · {bill.providerName}
            </h3>
            <p className="text-lg text-[var(--saarthi-text-muted)]">
              Amount: <span className="font-bold text-[var(--saarthi-text)] tabular-nums">₹{bill.amountInr.toLocaleString('en-IN')}</span>
              {' · '}
              Status: {bill.status === 'completed' ? 'Payment completed' : 'Authentication required'}
            </p>
          </div>
        </div>

        {bill.status === 'auth_required' && (
          <div className="space-y-3">
            <p className="text-sm text-[var(--saarthi-text-muted)] flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Prototype flow: SAARTHI never asks for or stores a UPI PIN.</span>
            </p>
            <button
              type="button"
              onClick={() => onAuthenticateBill(bill.billId)}
              className="w-full min-h-[56px] px-6 py-4 rounded-2xl bg-[var(--saarthi-accent)] text-white text-lg font-bold hover:brightness-105 transition-all"
            >
              Complete Secure Authentication
            </button>
          </div>
        )}

        {bill.status === 'completed' && (
          <div className="flex items-center gap-3 text-emerald-700 font-semibold text-lg">
            <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
            <span>Secure authentication verified · Payment completed</span>
          </div>
        )}
      </div>
    );
  }

  // 7. Active News Briefing
  if (result.activeNews) {
    return (
      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Newspaper className="w-6 h-6 text-[var(--saarthi-accent)]" aria-hidden="true" />
            <div>
              <p className="text-sm text-[var(--saarthi-text-muted)] capitalize">
                {result.activeNews.category} News · {result.activeNews.language.toUpperCase()}
              </p>
              <h3 className="text-xl font-bold font-display text-[var(--saarthi-text)]">
                {result.activeNews.headline}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onReplayAudio(result.activeNews!.ttsText || result.activeNews!.spokenSummary, result.activeNews!.language)}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--saarthi-border)] text-sm font-semibold text-[var(--saarthi-text)] inline-flex items-center gap-2 hover:bg-[var(--saarthi-surface-muted)] shrink-0"
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
            <span>Listen Again</span>
          </button>
        </div>

        <div className="divide-y divide-[var(--saarthi-border)]">
          {result.activeNews.articles.map((article) => (
            <div key={article.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
              <p className="text-base font-semibold text-[var(--saarthi-text)]">{article.title}</p>
              <p className="text-sm text-[var(--saarthi-text-muted)]">
                {article.source} · {article.publishedLabel}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 8. Active Voice Game
  if (result.activeGame) {
    const game = result.activeGame;
    return (
      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-[var(--saarthi-accent)]">
            <Gamepad2 className="w-6 h-6" aria-hidden="true" />
            <span className="text-lg font-bold capitalize">SAARTHI {game.gameType}</span>
          </div>
          <p className="text-base font-semibold text-[var(--saarthi-text-muted)] tabular-nums">
            Q{game.currentQuestionIndex || game.round}/{game.totalQuestions || 5} · Score {game.score}
          </p>
        </div>

        {game.currentQuestion && (
          <p className="text-xl font-semibold text-[var(--saarthi-text)] leading-relaxed">
            {game.currentQuestion}
          </p>
        )}

        {game.options.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {game.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => onSelectGameOption(opt)}
                className="min-h-[52px] px-4 py-3 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] hover:border-[var(--saarthi-accent)] text-left text-base font-semibold text-[var(--saarthi-text)] transition-colors"
              >
                {opt}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 8b. Active Activity Update
  if (result.activeActivity) {
    return (
      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-base font-semibold text-[var(--saarthi-accent)] flex items-center gap-2">
            <Users className="w-5 h-5" aria-hidden="true" />
            <span>{result.activeActivity.joined ? 'Joined Activity' : 'Activity Details'}</span>
          </p>
          <p className="text-xl font-bold text-[var(--saarthi-text)]">{result.activeActivity.title}</p>
          <p className="text-base text-[var(--saarthi-text-muted)]">
            {result.activeActivity.dayLabel} · {result.activeActivity.timeStr} · {result.activeActivity.location}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenView('activities')}
          className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[var(--saarthi-border)] text-base font-semibold hover:bg-[var(--saarthi-surface-muted)] shrink-0"
        >
          View Activities
        </button>
      </div>
    );
  }

  // 9. Created Reminder / Memory / Event confirmation summary
  if (result.createdReminder) {
    return (
      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-base font-semibold text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            <span>Reminder created</span>
          </p>
          <p className="text-xl font-bold text-[var(--saarthi-text)]">{result.createdReminder.title}</p>
          <p className="text-base text-[var(--saarthi-text-muted)] tabular-nums">
            {result.createdReminder.dateStr} · {result.createdReminder.timeStr} · {result.createdReminder.type}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenView('reminders')}
          className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[var(--saarthi-border)] text-base font-semibold hover:bg-[var(--saarthi-surface-muted)] shrink-0"
        >
          View All
        </button>
      </div>
    );
  }

  if (result.createdMemory) {
    return (
      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-base font-semibold text-emerald-700 flex items-center gap-2">
            <HeartHandshake className="w-5 h-5" aria-hidden="true" />
            <span>Saved to approved memory</span>
          </p>
          <p className="text-xl font-bold text-[var(--saarthi-text)]">{result.createdMemory.keyLabel}</p>
          <p className="text-base text-[var(--saarthi-text-muted)]">{result.createdMemory.valueText}</p>
        </div>
        <button
          type="button"
          onClick={() => onOpenView('memory')}
          className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[var(--saarthi-border)] text-base font-semibold hover:bg-[var(--saarthi-surface-muted)] shrink-0"
        >
          Manage
        </button>
      </div>
    );
  }

  if (result.createdEvent || result.activeEventDraft) {
    return (
      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-base font-semibold text-[var(--saarthi-accent)] flex items-center gap-2">
            <Users className="w-5 h-5" aria-hidden="true" />
            <span>{result.createdEvent ? 'Community gathering planned' : 'Planning gathering...'}</span>
          </p>
          {result.createdEvent ? (
            <>
              <p className="text-xl font-bold text-[var(--saarthi-text)]">{result.createdEvent.title}</p>
              <p className="text-base text-[var(--saarthi-text-muted)] tabular-nums">
                {result.createdEvent.dateStr} · {result.createdEvent.location} · {result.createdEvent.invitedCount} friends
              </p>
            </>
          ) : (
            <p className="text-base text-[var(--saarthi-text-muted)]">
              {result.activeEventDraft?.dateStr} · {result.activeEventDraft?.location || 'Choosing location'}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onOpenView('community')}
          className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[var(--saarthi-border)] text-base font-semibold hover:bg-[var(--saarthi-surface-muted)] shrink-0"
        >
          Community
        </button>
      </div>
    );
  }

  return null;
}
