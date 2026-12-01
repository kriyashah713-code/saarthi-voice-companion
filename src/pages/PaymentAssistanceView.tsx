import { ArrowLeft, CheckCircle2, CreditCard, Lock, Mic, XCircle } from 'lucide-react';
import { VoiceResponseService } from '../services/voiceResponseService';
import type { AppView, BillItem, VoiceActionResult } from '../types';

interface PaymentAssistanceViewProps {
  bills: BillItem[];
  lastResult: VoiceActionResult | null;
  onVoicePayBill: (bill: BillItem) => void;
  onConfirmAction: (approved: boolean) => void;
  onAuthenticateBill: (billId: number) => void;
  onNavigate: (view: AppView) => void;
}

export function PaymentAssistanceView({
  bills,
  lastResult,
  onVoicePayBill,
  onConfirmAction,
  onAuthenticateBill,
  onNavigate,
}: PaymentAssistanceViewProps) {
  const activePay = lastResult?.activeBillPayment;
  const isPayConfirm =
    lastResult?.requiresConfirmation && lastResult?.pendingConfirmation?.actionType === 'PAY_BILL';

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold font-display text-[var(--saarthi-text)]">
            Payment Assistance
          </h1>
          <p className="text-lg text-[var(--saarthi-text-muted)]">
            Say "Mare electricity bill bharvu che" for guided, confirmed bill assistance.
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

      {/* Security Guarantee Banner */}
      <div className="rounded-3xl bg-[var(--saarthi-accent-soft)]/70 border border-[var(--saarthi-accent)]/30 p-5 sm:p-6 flex items-start gap-3">
        <Lock className="w-6 h-6 text-[var(--saarthi-accent)] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-base sm:text-lg text-[var(--saarthi-text)]">
          Safety promise: SAARTHI confirms every bill amount aloud first and never requests, displays, or stores your UPI PIN or bank password.
        </p>
      </div>

      {/* Active Voice Bill Flow */}
      {isPayConfirm && lastResult?.pendingConfirmation && (
        <section className="rounded-3xl bg-[var(--saarthi-surface)] border-2 border-[var(--saarthi-accent)] p-6 sm:p-8 space-y-5">
          <p className="text-sm font-bold text-[var(--saarthi-accent)] uppercase">
            Confirmation Required · {lastResult.pendingConfirmation.summaryLabel}
          </p>
          <p className="text-2xl font-bold text-[var(--saarthi-text)]">
            {lastResult.pendingConfirmation.promptText}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onConfirmAction(true)}
              className="min-h-[54px] px-6 py-3.5 rounded-2xl bg-[var(--saarthi-accent)] text-white text-lg font-bold inline-flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              <span>Yes, Open Payment</span>
            </button>
            <button
              type="button"
              onClick={() => onConfirmAction(false)}
              className="min-h-[54px] px-6 py-3.5 rounded-2xl bg-white border border-[var(--saarthi-border)] text-[var(--saarthi-text)] text-lg font-semibold inline-flex items-center justify-center gap-2"
            >
              <XCircle className="w-6 h-6" aria-hidden="true" />
              <span>No, Cancel</span>
            </button>
          </div>
        </section>
      )}

      {!isPayConfirm && activePay && (
        <section className="rounded-3xl bg-[var(--saarthi-surface)] border-2 border-[var(--saarthi-accent)] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3 text-[var(--saarthi-accent)] font-semibold">
            <CreditCard className="w-6 h-6" aria-hidden="true" />
            <span>Guided Bill Payment</span>
          </div>
          <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)] capitalize">
            {activePay.serviceType} · {activePay.providerName}
          </h2>
          <p className="text-xl text-[var(--saarthi-text-muted)] tabular-nums">
            Amount: <strong className="text-[var(--saarthi-text)]">₹{activePay.amountInr.toLocaleString('en-IN')}</strong>
          </p>

          {activePay.status === 'auth_required' && (
            <button
              type="button"
              onClick={() => onAuthenticateBill(activePay.billId)}
              className="w-full sm:w-auto min-h-[56px] px-7 py-4 rounded-2xl bg-[var(--saarthi-accent)] text-white text-lg font-bold hover:brightness-105"
            >
              Complete Secure Authentication
            </button>
          )}

          {activePay.status === 'completed' && (
            <p className="text-lg font-semibold text-[var(--saarthi-teal)] flex items-center gap-2">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              <span>Secure authentication verified · Payment completed</span>
            </p>
          )}
        </section>
      )}

      {/* Bills List */}
      <section className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8 space-y-5">
        <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
          Your Monthly Bills
        </h2>

        <ul className="divide-y divide-[var(--saarthi-border)]">
          {bills.map((bill) => (
            <li
              key={bill.id}
              className="py-5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="text-xl font-bold text-[var(--saarthi-text)] capitalize">
                  {bill.serviceType} · {bill.providerName}
                </p>
                <p className="text-base text-[var(--saarthi-text-muted)] tabular-nums">
                  ₹{bill.amountInr.toLocaleString('en-IN')} · Due {bill.dueDate} ·{' '}
                  <span className="font-semibold">
                    {bill.status === 'paid' ? 'Paid' : 'Pending'}
                  </span>
                </p>
              </div>

              {bill.status === 'pending' ? (
                <button
                  type="button"
                  onClick={() => {
                    VoiceResponseService.unlockAudio();
                    onVoicePayBill(bill);
                  }}
                  className="min-h-[50px] px-5 py-3 rounded-2xl bg-[var(--saarthi-accent-soft)] text-[var(--saarthi-accent)] text-base font-bold inline-flex items-center gap-2 shrink-0 hover:brightness-95"
                >
                  <Mic className="w-5 h-5" aria-hidden="true" />
                  <span>Pay via Voice</span>
                </button>
              ) : (
                <span className="text-base font-semibold text-[var(--saarthi-teal)] inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  <span>Paid</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
