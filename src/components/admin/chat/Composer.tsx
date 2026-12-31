"use client";
// La caja de escribir del panel: respuestas listas («/»), imágenes pegadas o arrastradas y el texto, que se guarda por pedido.
import { Fragment, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { ImagePlus, RotateCw, SendHorizontal, X, Zap } from "lucide-react";
import { chatTokens, plainChat, toggleMark } from "@/lib/chatFormat";
import { CHAT_MAX_TEXT } from "@/lib/orderChat";
import { type QuickReply, type ReplyGroup, searchKey } from "../quickReplies";
import { ErrorLine, ScrollRow } from "./bits";
import { type Draft, MAX_SHOTS, type Outgoing, readShots } from "./store";
import { readTiktokQr, type TiktokQr } from "./tiktokSend";

/** Los atajos llevan un emoji delante en sus datos; en los botones sobra. */
const plain = (label: string) => label.replace(/^[^\p{L}\p{N}«¿¡(]+/u, "");

/** `use`: deja en la caja el atajo con ese `id` (una sola vez). */
export interface ComposerHandle { addFiles: (files: File[]) => void; focus: () => void; use: (id: string) => void }

export function Composer({ draft, groups, closed, wide, compact, typing, flat, onWriting, toMessage, hold, onQr, ref }: {
  draft: Draft;
  groups: ReplyGroup[];
  /** El chat está cerrado para el cliente: lo lee, pero no puede responder. */
  closed: boolean;
  wide: boolean;
  /** Angosto y en un celular. */
  compact: boolean;
  /** Celular con el teclado abierto: con algo ya escrito, los atajos dejan su sitio a los mensajes. */
  typing: boolean;
  /** Celular echado: con el teclado abierto no caben los atajos. */
  flat: boolean;
  /** Empieza o deja de escribir. */
  onWriting: (on: boolean) => void;
  /** Texto → mensaje (el código del Club y el link del Nitro van con su propio formato). */
  toMessage: (text: string) => Outgoing;
  /** Antes de mandar algo que ya es la entrega: false = se arrepintió. null = se envía sin preguntar. */
  hold: (m: Outgoing) => Promise<boolean> | null;
  /** Entre las imágenes hay un QR para entrar a TikTok, que no se manda por el chat. Devuelve qué decir (null = ya se ocupó). */
  onQr: (qr: TiktokQr) => string | null;
  ref?: Ref<ComposerHandle>;
}) {
  const { text, shots } = draft;
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState<{ q: string; i: number; slash: boolean } | null>(null);
  const chips = useMemo(() => groups.slice(0, 2).flatMap((g) => g.replies).slice(0, 8), [groups]);
  const found = useMemo(() => {
    if (!menu) return [];
    const k = searchKey(menu.q.trim());
    return groups.flatMap((g) => g.replies.filter((r) => !k || searchKey(`${r.label} ${plainChat(r.text)} ${g.title}`).includes(k)).map((r) => ({ ...r, group: g })));
  }, [menu, groups]);
  const at = menu ? Math.min(menu.i, found.length - 1) : -1;
  const focus = () => requestAnimationFrame(() => inputRef.current?.focus());

  const apply = (r: QuickReply, replace: boolean) => {
    draft.setText(replace || !text.trim() ? r.text : `${text.trimEnd()} ${r.text}`);
    setMenu(null); focus();
  };
  const mark = (m: "*" | "_") => {
    const el = inputRef.current;
    if (!el) return;
    const next = toggleMark(text, el.selectionStart, el.selectionEnd, m);
    if (next.text.length > CHAT_MAX_TEXT) return;
    if (next.text !== text) {
      // Se cambia solo lo distinto y como si se escribiera: así Ctrl+Z lo deshace.
      const short = Math.min(text.length, next.text.length);
      let a = 0, z = 0;
      while (a < short && text[a] === next.text[a]) a += 1;
      while (z < short - a && text[text.length - 1 - z] === next.text[next.text.length - 1 - z]) z += 1;
      const put = next.text.slice(a, next.text.length - z);
      el.setSelectionRange(a, text.length - z);
      if (!document.execCommand(put ? "insertText" : "delete", false, put)) {
        draft.setText(next.text);
        requestAnimationFrame(() => el.setSelectionRange(next.from, next.to));
        return;
      }
    }
    el.setSelectionRange(next.from, next.to); // enseguida: lo que se teclee después ya cae en su sitio
  };
  const styled = useMemo(() => chatTokens(text).some((x) => x.b || x.i), [text]);
  const onText = (v: string) => {
    draft.setText(v);
    if (v.startsWith("/") && !v.includes("\n")) setMenu({ q: v.slice(1), i: 0, slash: true });
    else if (menu?.slash) setMenu(null);
  };
  const openMenu = () => {
    if (menu) { setMenu(null); return; }
    if (!text.trim()) { draft.setText("/"); setMenu({ q: "", i: 0, slash: true }); }
    else setMenu({ q: "", i: 0, slash: false });
    focus();
  };
  async function addFiles(files: File[]) {
    // En cualquier pedido: pegado en el chat equivocado, otro cliente abriría esa sesión.
    let qr: TiktokQr | null = null;
    const send: File[] = [];
    for (const f of files) { const r = await readTiktokQr(f); if (r.url !== null) qr ??= r; else send.push(f); }
    const warn = qr ? onQr(qr) : null;
    const { shots: add, error: e } = await readShots(send, MAX_SHOTS - shots.length);
    draft.setShots((prev) => [...prev, ...add].slice(0, MAX_SHOTS));
    setError(warn || e); if (!qr || warn) focus();
  }
  useImperativeHandle(ref, () => ({
    addFiles: (f) => void addFiles(f), focus,
    use: (id) => { const r = groups.flatMap((g) => g.replies).find((x) => x.id === id); if (r && !text.includes(r.text)) apply(r, text.startsWith("/")); else focus(); },
  }));

  const empty = !text.trim() && !shots.length;
  // Lo que falló puede haber quedado más arriba, tapado por lo que sí salió después.
  const failed = draft.out.filter((m) => m.state === "failed"), buried = failed.length > 1 || (failed.length === 1 && draft.out.at(-1) !== failed[0]);
  /** Primero las imágenes, en orden, y luego el texto. Lo que no salga queda en el chat con «Reintentar». */
  async function send() {
    if (empty) return;
    const t = text.trim(), m = t ? toMessage(t) : null, asked = m && hold(m);
    if (asked && !(await asked)) { focus(); return; }
    draft.send([...shots.map((image) => ({ image })), ...(m ? [m] : [])]);
    draft.setShots(() => []); draft.setText("");
    setError(""); setMenu(null); focus();
  }

  return (
    <div className={`relative flex-shrink-0 border-t border-line bg-card px-3 ${!compact ? "space-y-2 pb-3 pt-2" : "space-y-1.5 pb-[max(0.5rem,var(--safe-b))] pt-1.5"}`}>
      {menu && (
        <div className="absolute inset-x-3 bottom-full z-20 mb-2 flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-float" onMouseDown={(e) => e.preventDefault()}
          style={{ maxHeight: `min(400px, 58vh, calc(var(--ks-seen, 100vh) - ${flat ? 72 : 130}px))` }}>
          <div className="flex min-h-11 flex-shrink-0 items-center gap-2 border-b border-line px-3.5 text-[13px] text-muted">
            <Zap size={16} className="text-primary" aria-hidden /> <b className="text-ink">Atajos</b>
            <span className="min-w-0 flex-1 truncate">{menu.slash ? (menu.q.trim() ? `«${menu.q.trim()}»` : "Escribe para buscar") : "Toca uno para añadirlo"}</span>
            {wide && <span className="flex-shrink-0 text-xs text-subtle">↑↓ elegir · Enter usar · Esc cerrar</span>}
            <button type="button" onClick={() => { setMenu(null); if (menu.slash) draft.setText(""); }} aria-label="Cerrar los atajos" className="-mr-2 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg hover:bg-card-hover hover:text-ink"><X size={17} aria-hidden /></button>
          </div>
          <div className="overflow-y-auto overscroll-contain py-1.5" role="listbox" id="ks-replies" aria-label="Atajos">
            {!found.length && <p className="px-3.5 py-4 text-[13px] text-muted">No hay atajos con «{menu.q.trim()}». Borra la «/» para escribir normal.</p>}
            {found.map((r, i) => (
              <Fragment key={r.id}>
                {(!i || found[i - 1].group.id !== r.group.id) && <p className="px-3.5 pb-1 pt-2.5 text-xs font-bold" style={{ color: `var(--${r.group.tone})` }}>{r.group.title}</p>}
                <button type="button" role="option" id={`ks-reply-${i}`} aria-selected={i === at} onClick={() => apply(r, menu.slash)}
                  onMouseEnter={() => setMenu((m) => (m && m.i !== i ? { ...m, i } : m))}
                  ref={i === at ? (el) => { el?.scrollIntoView({ block: "nearest" }); } : undefined}
                  className={`flex w-full flex-col gap-0.5 px-3.5 py-2 text-left ${i === at ? "bg-primary-soft" : ""}`}>
                  <span className="text-[13px] font-bold text-ink">{plain(r.label)}</span>
                  <span className="line-clamp-2 whitespace-pre-line text-[13px] leading-snug text-muted">{plainChat(r.text)}</span>
                </button>
              </Fragment>
            ))}
          </div>
        </div>
      )}

      {/* Tocar un atajo o «Enviar» no cierra el teclado: el cursor sigue en la caja (onMouseDown). */}
      <div className={`flex items-center gap-1.5 ${typing && (flat || (text.trim() && !menu)) ? "hidden" : ""}`}>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={openMenu} aria-expanded={!!menu} title="Todos los atajos de este pedido (también escribiendo «/»)"
          className="inline-flex min-h-10 flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary-soft px-3.5 text-[13px] font-bold text-primary lg:min-h-8 lg:px-3">
          <Zap size={15} aria-hidden /> Atajos {wide && <kbd className="rounded border border-line bg-card px-1.5 font-mono text-xs text-muted">/</kbd>}
        </button>
        <ScrollRow key={chips.map((r) => r.id).join()} label="Atajos más usados">
          {chips.map((r) => (
            <button key={r.id} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => apply(r, text.startsWith("/") && !text.includes("\n"))} title={plainChat(r.text)}
              className="inline-flex min-h-10 flex-shrink-0 items-center whitespace-nowrap rounded-full border border-line bg-card px-3.5 text-[13px] font-semibold text-muted transition-colors hover:border-primary hover:text-ink lg:min-h-8 lg:px-3">{plain(r.label)}</button>
          ))}
        </ScrollRow>
      </div>

      {shots.length > 0 && (
        <div className="flex items-center gap-2.5 overflow-x-auto py-0.5">
          {shots.map((s, i) => (
            <div key={s.id} className="relative h-[72px] w-[72px] flex-shrink-0 overflow-hidden rounded-[10px] border border-line bg-sunken">
              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL) */}
              <img src={s.preview} alt={`Imagen ${i + 1} por enviar`} className="h-full w-full object-cover" />
              <button type="button" onClick={() => draft.setShots((p) => p.filter((x) => x.id !== s.id))} aria-label={`Quitar la imagen ${i + 1}`} className="absolute right-0 top-0 flex h-10 w-10 items-start justify-end p-1">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white"><X size={14} aria-hidden /></span>
              </button>
            </div>
          ))}
          <span className="flex-shrink-0 text-[13px] text-muted">{shots.length === 1 ? "1 imagen lista" : `${shots.length} imágenes listas`}</span>
        </div>
      )}
      {error && <ErrorLine>{error}</ErrorLine>}
      {buried && (
        <div className="flex items-center justify-between gap-3">
          <ErrorLine>{failed.length === 1 ? "1 mensaje no se envió" : `${failed.length} mensajes no se enviaron`}</ErrorLine>
          <button type="button" onClick={() => failed.forEach((m) => draft.retry(m.clientId))} className="btn btn-secondary btn-sm min-h-11 px-3 lg:min-h-9"><RotateCw size={16} aria-hidden /> Reintentar {failed.length > 1 ? "todo" : ""}</button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <input ref={fileRef} type="file" accept="image/*" multiple hidden aria-label="Imágenes para enviar"
          onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; if (fs.length) void addFiles(fs); }} />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={shots.length >= MAX_SHOTS} aria-label="Adjuntar imágenes" title="Adjuntar imágenes (también puedes pegarlas con Ctrl+V o arrastrarlas)" className="btn btn-secondary btn-icon">
          <ImagePlus size={20} aria-hidden />
        </button>
        <textarea ref={inputRef} value={text} rows={1} maxLength={CHAT_MAX_TEXT} onChange={(e) => onText(e.target.value)} onFocus={() => onWriting(true)} onBlur={() => { setMenu(null); onWriting(false); }}
          onKeyDown={(e) => {
            if (menu && found.length && !e.nativeEvent.isComposing) {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const d = e.key === "ArrowDown" ? 1 : -1;
                setMenu({ ...menu, i: (at + d + found.length) % found.length });
                return;
              }
              if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") { e.preventDefault(); apply(found[at], menu.slash); return; }
            }
            if (menu && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setMenu(null); return; }
            if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && /^[bi]$/i.test(e.key)) { e.preventDefault(); if (!menu?.slash) mark(/b/i.test(e.key) ? "*" : "_"); return; }
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); }
          }}
          aria-label="Mensaje para el cliente" aria-controls={menu ? "ks-replies" : undefined} aria-activedescendant={menu && at >= 0 ? `ks-reply-${at}` : undefined}
          placeholder={closed ? (wide ? "Chat cerrado: el cliente lo lee, pero no puede responder" : "Chat cerrado para el cliente") : "Escribe un mensaje"}
          // 16px en el celular: con menos, el iPhone hace zoom al escribir.
          className="field max-h-40 min-h-11 min-w-0 flex-1 resize-none py-2.5 text-base leading-snug lg:text-sm" style={{ fieldSizing: "content" } as React.CSSProperties} />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void send()} disabled={empty} aria-label="Enviar" title="Enviar (Enter)" className="btn btn-primary btn-icon"><SendHorizontal size={19} aria-hidden /></button>
      </div>
      {styled && <p className="text-xs text-subtle">Al cliente le llega así: *<b>negrita</b>* y _<i>cursiva</i>_, sin los signos.</p>}
      {text.length > CHAT_MAX_TEXT - 100 && <p className="text-right text-xs text-subtle">{text.length} de {CHAT_MAX_TEXT}</p>}
    </div>
  );
}
