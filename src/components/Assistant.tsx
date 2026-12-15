import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { askAssistant } from '../lib/assistant';
import type { AssistantAction, AssistantReply } from '../lib/assistant';
import type { GradeId, LevelId, SubjectId } from '../types';
import { FORMAT_BY_ID, LEVEL_BY_ID, SUBJECT_BY_ID } from '../data/taxonomy';
import type { CatalogPreset, TrackMap } from '../App';
import type { Page } from './Header';

interface Props {
  track: TrackMap;
  hasPlan: boolean;
  onOpenMaterial: (id: string) => void;
  onOpenCatalog: (preset: CatalogPreset) => void;
  onNavigate: (page: Page) => void;
  onBuildPlan: (params: { subject: SubjectId; grade: GradeId; level: LevelId; weeks: number; hours: number }) => void;
}

interface Message {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  reply?: AssistantReply;
}

const GREETING: AssistantReply = askAssistant('', { track: {}, hasPlan: false });

export function Assistant({ track, hasPlan, onOpenMaterial, onOpenCatalog, onNavigate, onBuildPlan }: Props) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([{ id: 0, role: 'assistant', text: GREETING.text, reply: GREETING }]);
  const nextId = useRef(1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const lastContext = useRef<{ subject?: SubjectId; grade?: GradeId; level?: LevelId }>({});

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Панель ведёт себя как модальное окно: Escape закрывает, Tab не уходит на страницу под ней.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, open]);

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    const reply = askAssistant(text, { track, hasPlan, last: lastContext.current });
    if (reply.context) lastContext.current = reply.context;
    // «Собрал стартовый план» должно быть правдой: план сохраняется сразу, а не после клика.
    if (reply.planDraft) onBuildPlan(reply.planDraft);
    setMessages((prev) => [
      ...prev,
      { id: nextId.current++, role: 'user', text },
      { id: nextId.current++, role: 'assistant', text: reply.text, reply },
    ]);
    setInput('');
  };

  const runAction = (action: AssistantAction) => {
    if (action.kind === 'catalog') onOpenCatalog(action.preset ?? {});
    if (action.kind === 'plan') onNavigate('plan');
    if (action.kind === 'track') onNavigate('track');
    if (action.kind === 'material' && action.materialId) onOpenMaterial(action.materialId);
    setOpen(false);
  };

  const last = messages[messages.length - 1];

  return (
    <>
      <button
        type="button"
        className={`assistant-launcher${open ? ' is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="assistant-panel"
        aria-label={open ? 'Свернуть ассистента' : 'Открыть ассистента'}
      >
        {open ? <X size={20} aria-hidden /> : <MessageCircle size={20} aria-hidden />}
        <span className="assistant-launcher-label">Ассистент</span>
      </button>

      {open && (
        <section
          className="assistant"
          id="assistant-panel"
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Ассистент по олимпиадной подготовке"
        >
          <header className="assistant-head">
            <span className="assistant-title">
              <Sparkles size={16} aria-hidden /> Ассистент
            </span>
            <span className="assistant-note">работает офлайн · без лимитов</span>
            <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Закрыть ассистента">
              <X size={16} aria-hidden />
            </button>
          </header>

          <div className="assistant-log" ref={listRef} aria-live="polite">
            {messages.map((message) =>
              message.role === 'user' ? (
                <p key={message.id} className="assistant-msg is-user">
                  {message.text}
                </p>
              ) : (
                <div key={message.id} className="assistant-msg is-bot">
                  <p>{message.text}</p>
                  {message.reply && message.reply.materials.length > 0 && (
                    <ul className="assistant-materials">
                      {message.reply.materials.map((material) => (
                        <li key={material.id}>
                          <button type="button" onClick={() => runAction({ label: material.title, kind: 'material', materialId: material.id })}>
                            <b>{material.title}</b>
                            <span>
                              {SUBJECT_BY_ID[material.subject].short} · {LEVEL_BY_ID[material.level].short} ·{' '}
                              {material.formats.map((f) => FORMAT_BY_ID[f].short).slice(0, 2).join(', ')}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {message.reply && message.reply.actions.length > 0 && (
                    <div className="assistant-actions">
                      {message.reply.actions.map((action) => (
                        <button key={action.label} type="button" className="chip" onClick={() => runAction(action)}>
                          {action.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ),
            )}
          </div>

          {last?.reply && last.reply.suggestions.length > 0 && (
            <div className="assistant-suggestions">
              {last.reply.suggestions.map((suggestion) => (
                <button key={suggestion} type="button" className="chip" onClick={() => send(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          <form
            className="assistant-form"
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
          >
            <label className="sr-only" htmlFor="assistant-input">
              Вопрос ассистенту
            </label>
            <input
              id="assistant-input"
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Например: архивы задач по физике для 9 класса"
              autoComplete="off"
            />
            <button type="submit" className="icon-btn" aria-label="Отправить" disabled={!input.trim()}>
              <Send size={16} aria-hidden />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
