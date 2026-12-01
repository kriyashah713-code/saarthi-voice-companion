import { CreditCard, Phone, Plus, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { normalizeText } from '../../shared/textUtils.ts';
import type { BillItem, Contact } from '../types';

interface FamilyViewProps {
  contacts: Contact[];
  bills: BillItem[];
  onAddContact: (input: { name: string; relation: string; phone: string; isTrusted: boolean }) => Promise<void>;
  onVoiceCallContact: (contact: Contact) => void;
  onVoicePayBill: (bill: BillItem) => void;
}

export function FamilyView({
  contacts,
  bills,
  onAddContact,
  onVoiceCallContact,
  onVoicePayBill,
}: FamilyViewProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [phone, setPhone] = useState('');
  const [isTrusted, setIsTrusted] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = normalizeText(name);
    const cleanRel = normalizeText(relation);
    const cleanPhone = normalizeText(phone);
    if (!cleanName || !cleanRel || !cleanPhone) return;
    await onAddContact({ name: cleanName, relation: cleanRel, phone: cleanPhone, isTrusted });
    setName('');
    setRelation('');
    setPhone('');
    setIsTrusted(false);
    setShowAdd(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold font-display text-[var(--saarthi-text)]">
            Family & Trusted Contacts
          </h1>
          <p className="text-lg text-[var(--saarthi-text-muted)]">
            Say "Mara son ne call karo" or "Priya ne message moklo" anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="min-h-[48px] px-5 py-2.5 rounded-2xl border border-[var(--saarthi-border)] bg-[var(--saarthi-surface)] text-base font-semibold inline-flex items-center gap-2 shrink-0 hover:bg-[var(--saarthi-surface-muted)]"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>{showAdd ? 'Close' : 'Add Contact'}</span>
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 space-y-4"
        >
          <h2 className="text-xl font-bold font-display">Add Family or Trusted Contact</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              className="min-h-[48px] px-4 rounded-xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-base"
            />
            <input
              type="text"
              required
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
              placeholder="Relation (e.g. Son, Daughter)"
              className="min-h-[48px] px-4 rounded-xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-base"
            />
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone number"
              className="min-h-[48px] px-4 rounded-xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-base"
            />
          </div>
          <label className="flex items-center gap-3 text-base cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={isTrusted}
              onChange={(e) => setIsTrusted(e.target.checked)}
              className="w-5 h-5 accent-[var(--saarthi-accent)]"
            />
            <span>Mark as trusted emergency contact</span>
          </label>
          <button
            type="submit"
            className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[var(--saarthi-accent)] text-white font-semibold"
          >
            Save Contact
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {contacts.map((c) => (
          <div
            key={c.id}
            className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 flex items-center justify-between gap-4"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-[var(--saarthi-text)] truncate">{c.name}</h2>
                {c.isTrusted && (
                  <ShieldCheck className="w-5 h-5 text-[var(--saarthi-accent)] shrink-0" aria-label="Trusted contact" />
                )}
              </div>
              <p className="text-base text-[var(--saarthi-text-muted)]">
                {c.relation} · <span className="tabular-nums">{c.phone}</span>
              </p>
              {c.notes && <p className="text-sm text-[var(--saarthi-text-muted)]">{c.notes}</p>}
            </div>

            <button
              type="button"
              onClick={() => onVoiceCallContact(c)}
              className="min-h-[52px] px-5 py-3 rounded-2xl bg-[var(--saarthi-accent-soft)] text-[var(--saarthi-accent)] font-semibold inline-flex items-center gap-2 hover:brightness-95 shrink-0"
            >
              <Phone className="w-5 h-5" aria-hidden="true" />
              <span>Call</span>
            </button>
          </div>
        ))}
      </div>

      {/* Bills Assistance Summary */}
      <section className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-3">
          <CreditCard className="w-6 h-6 text-[var(--saarthi-accent)]" aria-hidden="true" />
          <h2 className="text-2xl font-bold font-display text-[var(--saarthi-text)]">
            Monthly Bills (Voice-Assisted)
          </h2>
        </div>
        <p className="text-base text-[var(--saarthi-text-muted)]">
          Say "Mare electricity bill bharvu che" to start a safe, confirmed payment flow.
        </p>
        <ul className="divide-y divide-[var(--saarthi-border)]">
          {bills.map((b) => (
            <li key={b.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-lg font-bold text-[var(--saarthi-text)] capitalize">
                  {b.serviceType} · {b.providerName}
                </p>
                <p className="text-base text-[var(--saarthi-text-muted)] tabular-nums">
                  ₹{b.amountInr.toLocaleString('en-IN')} · Due {b.dueDate} · {b.status === 'paid' ? 'Paid' : 'Pending'}
                </p>
              </div>
              {b.status === 'pending' && (
                <button
                  type="button"
                  onClick={() => onVoicePayBill(b)}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[var(--saarthi-border)] text-base font-semibold hover:border-[var(--saarthi-accent)] shrink-0"
                >
                  Pay via Voice
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
