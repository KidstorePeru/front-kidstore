"use client";
// Cobro con captura: qué juegos piden el comprobante al comprar y se atienden por el chat.
import { useState } from "react";
import { useVisibility } from "@/context/VisibilityContext";
import { flowOn, PROOF_FLOW_KEYS } from "@/lib/paymentProof";
import { ask, snack } from "./ask";
import { saveSwitch } from "./siteConfig";
import { StatusPill } from "./status";
import { Switch } from "./ui";

// Interruptores: comprobante obligatorio + chat del pedido. Fortnite, uno por grupo (site_config
// "flow:comprobante", "flow:comprobante:paquetes", "flow:comprobante:pases"); el resto, uno por juego
// ("flow:comprobante:<juego>", ver GAMES en lib/paymentProof.ts). Si no existe en la base de datos cuenta como
// ENCENDIDO (desde 2026-12-07 todos los pedidos se completan en la web): solo se apaga a propósito.
// TikTok no está: sin captura no hay chat, y ahí va el QR de sus monedas. El servidor la pide siempre.
const PROOF_SWITCHES: { key: string; label: string; what: string }[] = [
  { key: PROOF_FLOW_KEYS.pavos,    label: "Pavos",               what: "pavos" },
  { key: PROOF_FLOW_KEYS.paquetes, label: "Paquetes",            what: "paquetes" },
  { key: PROOF_FLOW_KEYS.pases,    label: "Pases y Club",        what: "pases y el Club de Fortnite" },
  { key: PROOF_FLOW_KEYS.tienda,   label: "Regalos de la tienda", what: "los regalos de la tienda diaria de Fortnite" },
  { key: PROOF_FLOW_KEYS.wildrift, label: "Wild Rift",           what: "los Wild Cores y paquetes de Wild Rift" },
  { key: PROOF_FLOW_KEYS.marvelrivals, label: "Marvel Rivals",   what: "los Lattices de Marvel Rivals" },
  { key: PROOF_FLOW_KEYS.pokemongo, label: "Pokémon GO",         what: "las Pokémonedas, pases y entradas de Pokémon GO" },
  { key: PROOF_FLOW_KEYS.genshin,  label: "Genshin Impact",      what: "los Cristales de Génesis, los Crononúcleos y la Bendición Welkin" },
  { key: PROOF_FLOW_KEYS.hsr,      label: "Honkai: Star Rail",   what: "las Esquirlas Oníricas y el Pase del Expreso" },
  { key: PROOF_FLOW_KEYS.zzz,      label: "Zenless Zone Zero",   what: "los Fotogramas y la Inter-Knot Membership" },
  { key: PROOF_FLOW_KEYS.wuwa,     label: "Wuthering Waves",     what: "la Lunita y la Suscripción Mensual (por cuenta o por UID)" },
  { key: PROOF_FLOW_KEYS.hok,      label: "Honor of Kings",      what: "los Tokens de Honor of Kings (por ID de jugador)" },
  { key: PROOF_FLOW_KEYS.freefire, label: "Free Fire",           what: "los Diamantes, el Pase Booyah y las tarjetas de Free Fire (por ID de jugador)" },
  { key: PROOF_FLOW_KEYS.bloodstrike, label: "Blood Strike",     what: "el Oro de Blood Strike (por ID de jugador)" },
  { key: PROOF_FLOW_KEYS.mlbb,     label: "Mobile Legends",      what: "los Diamantes y el Pase Semanal de Mobile Legends (por ID y Zone ID)" },
  { key: PROOF_FLOW_KEYS.stumbleguys, label: "Stumble Guys",     what: "las Gemas de Stumble Guys (por ID de usuario)" },
  { key: PROOF_FLOW_KEYS.lol,      label: "League of Legends",   what: "los RP de League of Legends (LAN y LAS)" },
  { key: PROOF_FLOW_KEYS.brawl,    label: "Brawl Stars",         what: "las Gemas y los pases de Brawl Stars" },
  { key: PROOF_FLOW_KEYS.tft,      label: "Teamfight Tactics",   what: "las TFT Coins" },
  { key: PROOF_FLOW_KEYS.rocketleague, label: "Rocket League",   what: "los Créditos de Rocket League" },
  { key: PROOF_FLOW_KEYS.roblox,   label: "Roblox",              what: "los Robux (por usuario, por cuenta, por grupo y por Gamepass) y Roblox Plus" },
  { key: PROOF_FLOW_KEYS.discord,  label: "Discord",             what: "Discord Nitro y las mejoras de servidor" },
];

export default function TabFlujo() {
  const { overrides, setOverride, refresh } = useVisibility();
  const [saving, setSaving] = useState<string | null>(null);
  const on = PROOF_SWITCHES.filter((sw) => flowOn(overrides, sw.key)).length;

  async function toggle(sw: (typeof PROOF_SWITCHES)[number]) {
    const next = !flowOn(overrides, sw.key);
    if (!next && !(await ask({ title: `¿Apagar el cobro con captura en ${sw.label}?`, tone: "danger", confirm: "Apagar",
      body: `Al comprar ${sw.what}, el cliente ya no subirá su captura: pagará y te escribirá por WhatsApp, como antes.` }))) return;
    setSaving(sw.key);
    setOverride(sw.key, next);
    const r = await saveSwitch(sw.key, next);
    if (r === true) { await refresh(); snack({ text: `${sw.label}: cobro con captura ${next ? "encendido" : "apagado"}`, ok: true }); }
    else { setOverride(sw.key, !next); snack({ text: r, ok: false }); }
    setSaving(null);
  }

  return (
    <div className="mx-auto grid max-w-[1280px] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line-soft px-4 py-4 lg:px-5">
          <h2 className="text-base font-bold text-ink">Por juego</h2><p className="text-[13px] text-muted">{on} de {PROOF_SWITCHES.length} encendidos</p>
        </div>
        <ul className="grid sm:grid-cols-2 [&>li]:border-b [&>li]:border-line-soft sm:[&>li:nth-child(odd)]:border-r">
          {PROOF_SWITCHES.map((sw) => {
            const active = flowOn(overrides, sw.key);
            return (
              <li key={sw.key} className="flex items-center gap-3 py-2 pl-4 pr-2 lg:pl-5">
                <span className="min-w-0 flex-1"><b className="block text-sm text-ink">{sw.label}</b><span className={`text-[13px] ${active ? "text-muted" : "font-semibold text-warn"}`}>{active ? "Pide captura y se atiende por chat" : "Apagado: por WhatsApp"}</span></span>
                <Switch on={active} busy={saving !== null} onClick={() => void toggle(sw)} label={`Cobro con captura en ${sw.label}`} />
              </li>
            );
          })}
        </ul>
      </section>
      <section className="panel space-y-4 p-4 text-[13px] leading-relaxed text-muted lg:p-5 [&_b]:text-ink">
        <h2 className="text-base font-bold text-ink">Cómo funciona</h2>
        <p><b>Encendido:</b> el cliente sube la captura de su pago al comprar, el pedido llega como <StatusPill status="verificar" /> y se atiende por el <b>chat del pedido</b>. Si hay que entrar a su cuenta, envía el acceso con el botón seguro del chat; los regalos y las recargas por UID o código no lo necesitan.</p>
        <p><b>Apagado:</b> ese juego funciona como antes: el cliente paga y te escribe por WhatsApp.</p>
        <p>Las <b>monedas de TikTok</b> no están en la lista: siempre piden la captura.</p>
        <p>El cambio se aplica al instante en la web. Los pedidos ya hechos no cambian.</p>
      </section>
    </div>
  );
}
