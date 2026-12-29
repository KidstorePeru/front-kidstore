"use client";
// Qué se muestra: ocultar juegos, pestañas o productos sin borrar nada.
import Image from "next/image";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { ChevronDown, Eye, EyeOff, SearchX } from "lucide-react";
import { CATALOG } from "@/config/catalog";
import { gameKey, isVisible, productKey, tabKey } from "@/config/visibility";
import { useVisibility } from "@/context/VisibilityContext";
import { games } from "@/data";
import { normalizeText } from "@/lib/search";
import { ask, snack } from "./ask";
import { canSellTiktok, saveSwitch } from "./siteConfig";
import { Tag } from "./status";
import { Chips, Empty, SearchBox, Switch } from "./ui";

type Game = (typeof CATALOG)[number];
const imageOf = (slug: string) => games.find((g) => g.slug === slug)?.image ?? "";

export default function TabProductos({ onSecurity }: { onSecurity: () => void }) {
  const { overrides, setOverride, refresh } = useVisibility();
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [search, setSearch] = useState("");
  const [only, setOnly] = useState<"todos" | "ocultos">("todos");
  const [openGame, setOpenGame] = useState<string | null>(null);
  const [openTab, setOpenTab] = useState<string | null>(null); // `${slug}:${tabId}`
  const query = normalizeText(useDeferredValue(search));
  useEffect(() => { void refresh(); }, [refresh]); // lo que diga el servidor manda sobre lo guardado en este navegador

  // Igual que en la tienda: lo elegido aquí si existe; si no, lo que dice el código; si no, visible.
  const visible = (key: string) => isVisible(key, overrides);

  /** Cambia una sola clave: así dos cambios seguidos no se pisan entre sí. */
  async function save(key: string, next: boolean, name: string, undo = true) {
    const done = () => setSaving((s) => { const n = new Set(s); n.delete(key); return n; });
    setSaving((s) => new Set(s).add(key));
    if (next && key === gameKey("tiktok") && !(await canSellTiktok(onSecurity))) return done();
    setOverride(key, next);
    const r = await saveSwitch(key, next);
    if (r !== true) setOverride(key, !next);
    done();
    snack(r === true ? { ok: true, text: `«${name}» ${next ? "ya se ve en la tienda" : "se ocultó de la tienda"}`, action: undo ? { label: "Deshacer", run: () => void save(key, !next, name, false) } : undefined } : { ok: false, text: r });
  }
  async function toggleGame(g: Game) {
    const key = gameKey(g.slug), next = !visible(key);
    if (!next && !(await ask({ title: `¿Ocultar ${g.name}?`, body: `Desaparece de la tienda al instante, con sus ${g.products.length} productos. No se borra nada: vuelve cuando quieras.`, confirm: "Ocultar", tone: "danger" }))) return;
    void save(key, next, g.name);
  }

  // Lo oculto de cada juego (él mismo, sus pestañas, extras y productos).
  const hidden = useMemo(() => new Map(CATALOG.map((g) => [g.slug, [gameKey(g.slug), ...(g.extras ?? []).map((e) => e.key), ...g.tabs.map((t) => tabKey(g.slug, t.id)), ...g.products.map((p) => productKey(g.slug, p.slug))]
    .filter((k) => !isVisible(k, overrides)).length])), [overrides]);
  const withHidden = CATALOG.filter((g) => hidden.get(g.slug)).length;
  const hit = (s: string) => !query || normalizeText(s).includes(query);
  const list = CATALOG.filter((g) => (only === "todos" || hidden.get(g.slug)) && (hit(g.name) || g.products.some((p) => hit(p.name)) || (g.extras ?? []).some((e) => hit(e.label))));

  const row = (key: string, label: string, small = false) => (
    <div key={key} className={`flex items-center gap-3 ${small ? "pl-4" : ""}`}>
      <span className={`min-w-0 flex-1 text-[13px] ${visible(key) ? "text-ink" : "text-subtle line-through"}`}>{label}</span>
      <Switch on={visible(key)} busy={saving.has(key)} onClick={() => void save(key, !visible(key), label)} label={`Mostrar ${label}`} />
    </div>
  );

  return (
    <div className="mx-auto max-w-[1100px] space-y-4">
      <p className="text-sm text-muted">Apaga un juego, una pestaña o un producto y sale de la tienda al instante, <b className="text-ink">sin borrar nada</b>. Si alguien entra por su enlace directo, va a la lista de juegos.</p>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBox value={search} onChange={setSearch} label="Buscar juegos y productos" placeholder="Buscar un juego o un producto…" className="min-w-0 flex-1" />
        <Chips label="Qué ver" value={only} onChange={setOnly} options={[{ id: "todos", label: "Todos", n: CATALOG.length, Icon: Eye }, { id: "ocultos", label: "Con algo oculto", n: withHidden, Icon: EyeOff }]} />
      </div>

      {!list.length ? (
        <Empty Icon={SearchX} title={query ? "Nada coincide" : "No hay nada oculto"} text={query ? "Prueba con otro nombre." : "Todo el catálogo se ve en la tienda."} />
      ) : (
        <ul className="panel divide-y divide-line-soft overflow-hidden">
          {list.map((g) => {
            const gk = gameKey(g.slug), shown = visible(gk), img = imageOf(g.slug), n = hidden.get(g.slug) ?? 0;
            const inside = !!query && !hit(g.name); // se encontró por un producto: se abre y se ven solo esos
            const open = openGame === g.slug || inside;
            return (
              <li key={g.slug}>
                <div className="flex items-center gap-1 pr-2 lg:pr-3">
                  <button type="button" aria-expanded={open} onClick={() => { setOpenGame(openGame === g.slug ? null : g.slug); setOpenTab(null); }} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-card-hover">
                    {img && <span className="relative h-11 w-11 flex-shrink-0 overflow-hidden rounded-xl"><Image src={img} alt="" fill sizes="88px" className="object-cover" /></span>}
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2"><b className="truncate text-sm text-ink">{g.name}</b>{!shown ? <Tag t="warn"><EyeOff size={13} aria-hidden /> Oculto</Tag> : n > 0 && <Tag t="warn">{n} {n === 1 ? "oculto" : "ocultos"} dentro</Tag>}</span>
                      <span className="block text-[13px] text-subtle">{g.products.length} {g.products.length === 1 ? "producto" : "productos"} en {g.tabs.length} {g.tabs.length === 1 ? "pestaña" : "pestañas"}</span>
                    </span>
                    <ChevronDown size={18} aria-hidden className={`flex-shrink-0 text-subtle transition-transform ${open ? "rotate-180" : ""}`} />
                  </button>
                  <Switch on={shown} busy={saving.has(gk)} onClick={() => void toggleGame(g)} label={`Mostrar ${g.name}`} />
                </div>
                {open && (
                  <div className="space-y-1 border-t border-line-soft bg-surface px-4 py-3 lg:px-5">
                    {!shown && <p className="pb-1 text-[13px] text-warn">El juego está oculto: lo de dentro tampoco se ve, aunque esté encendido.</p>}
                    {(g.extras ?? []).filter((e) => !inside || hit(e.label)).map((e) => row(e.key, e.label))}
                    {g.tabs.map((t) => {
                      const items = g.products.filter((p) => p.tab === t.id && (!inside || hit(p.name))), id = `${g.slug}:${t.id}`, key = tabKey(g.slug, t.id);
                      if (inside && !items.length) return null;
                      const tabOpen = openTab === id || inside, off = items.filter((p) => !visible(productKey(g.slug, p.slug))).length;
                      return (
                        <div key={t.id}>
                          <div className="flex items-center gap-3">
                            <button type="button" aria-expanded={tabOpen} disabled={!items.length} onClick={() => setOpenTab(tabOpen ? null : id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left disabled:cursor-default">
                              <span className={`truncate text-sm font-semibold ${visible(key) ? "text-ink" : "text-subtle line-through"}`}>{t.label}</span>
                              <span className="flex-shrink-0 text-[13px] text-subtle">{items.length ? `${items.length} ${items.length === 1 ? "producto" : "productos"}${off ? `, ${off} ${off === 1 ? "oculto" : "ocultos"}` : ""}` : "sin productos"}</span>
                              {items.length > 0 && <ChevronDown size={16} aria-hidden className={`flex-shrink-0 text-subtle transition-transform ${tabOpen ? "rotate-180" : ""}`} />}
                            </button>
                            <Switch on={visible(key)} busy={saving.has(key)} onClick={() => void save(key, !visible(key), `Pestaña ${t.label}`)} label={`Mostrar la pestaña ${t.label} de ${g.name}`} />
                          </div>
                          {tabOpen && items.length > 0 && <div className="ml-1 border-l border-line pb-2">{items.map((p) => row(productKey(g.slug, p.slug), p.name, true))}</div>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
