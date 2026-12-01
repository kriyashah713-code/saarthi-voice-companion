import { Check, Edit3, HeartHandshake, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { normalizeText } from '../../shared/textUtils.ts';
import type { MemoryItem } from '../types';

interface MemoryViewProps {
  memories: MemoryItem[];
  onUpdateMemory: (id: number, keyLabel: string, valueText: string) => Promise<void>;
  onDeleteMemory: (id: number) => Promise<void>;
}

export function MemoryView({ memories, onUpdateMemory, onDeleteMemory }: MemoryViewProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftKey, setDraftKey] = useState('');
  const [draftValue, setDraftValue] = useState('');

  const startEdit = (m: MemoryItem) => {
    setEditingId(m.id);
    setDraftKey(m.keyLabel);
    setDraftValue(m.valueText);
  };

  const saveEdit = async (id: number) => {
    const cleanKey = normalizeText(draftKey);
    const cleanVal = normalizeText(draftValue);
    if (!cleanKey || !cleanVal) return;
    await onUpdateMemory(id, cleanKey, cleanVal);
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-extrabold font-display text-[var(--saarthi-text)]">
          Approved Personal Memory
        </h1>
        <p className="text-lg text-[var(--saarthi-text-muted)]">
          Only items you explicitly ask SAARTHI to remember are stored here. Edit or remove anytime.
        </p>
      </div>

      <div className="rounded-3xl bg-[var(--saarthi-surface)] border border-[var(--saarthi-border)] p-6 sm:p-8">
        {memories.length === 0 ? (
          <div className="text-center py-10 space-y-3">
            <HeartHandshake className="w-10 h-10 text-[var(--saarthi-text-muted)] mx-auto" aria-hidden="true" />
            <p className="text-xl font-semibold text-[var(--saarthi-text)]">No saved memories yet</p>
            <p className="text-base text-[var(--saarthi-text-muted)]">
              Say "Mara grandson nu birthday 14 March che, yaad rakhjo" to save a memory.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--saarthi-border)]">
            {memories.map((m) => {
              const isEditing = editingId === m.id;
              return (
                <li key={m.id} className="py-5 first:pt-0 last:pb-0">
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={draftKey}
                          onChange={(e) => setDraftKey(e.target.value)}
                          className="min-h-[48px] px-4 rounded-xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-base"
                        />
                        <input
                          type="text"
                          value={draftValue}
                          onChange={(e) => setDraftValue(e.target.value)}
                          className="min-h-[48px] px-4 rounded-xl border border-[var(--saarthi-border)] bg-[var(--saarthi-bg)] text-base"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(m.id)}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--saarthi-accent)] text-white font-semibold inline-flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--saarthi-border)] font-semibold inline-flex items-center gap-1.5"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                          <span>Cancel</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-sm text-[var(--saarthi-text-muted)] capitalize">
                          {m.category} · User-approved
                        </p>
                        <p className="text-xl font-bold text-[var(--saarthi-text)]">{m.keyLabel}</p>
                        <p className="text-lg text-[var(--saarthi-text-muted)]">{m.valueText}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(m)}
                          aria-label={`Edit ${m.keyLabel}`}
                          className="min-h-[48px] min-w-[48px] rounded-xl border border-[var(--saarthi-border)] flex items-center justify-center hover:border-[var(--saarthi-accent)]"
                        >
                          <Edit3 className="w-5 h-5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMemory(m.id)}
                          aria-label={`Delete ${m.keyLabel}`}
                          className="min-h-[48px] min-w-[48px] rounded-xl border border-[var(--saarthi-border)] flex items-center justify-center hover:border-[var(--saarthi-danger)] hover:text-[var(--saarthi-danger)]"
                        >
                          <Trash2 className="w-5 h-5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
