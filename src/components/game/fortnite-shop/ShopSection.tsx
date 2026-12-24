"use client";
import { memo, useMemo, useState, type CSSProperties } from "react";
import OfferCard from "./OfferCard";
import Slanted from "./Slanted";
import type { Offer, ShopGroup, ShopSection as Section } from "./model";
import type { ShopText } from "./i18n";

// Secciones de terror de la tienda oficial (Fortnite: Pesadillas, Casillero del terror, Five
// Nights at Freddy's, Poppy Playtime, Monstruos de Universal…). Solo añade una clase: el estilo
// (🎃 y brillo naranja) está en public/seasons/halloween.css y no cambia el orden de la tienda.
const SPOOKY = /pesadilla|nightmare|fortnitemares|terror|horror|miedo|scary|spooky|freddy|poppy playtime|monstruo|monster|universal|halloween|zombi|fantasma|ghost|calabaza|pumpkin|vampir|bruja|witch|muert|undead|99 nights|stranger things/i;
const isSpooky = (s: Section) => SPOOKY.test(`${s.name} ${s.category ?? ""}`);

// Ofertas visibles en un grupo "expandableList" (pistas) antes de pulsar "Ver todo".
const LIST_PREVIEW = 4;

// En celular (2 columnas) cada sección enseña 8 huecos y el resto queda detrás de «Ver todo». En pantallas más grandes
// se ven todas. Los objetos siguen en la página: solo se ocultan con CSS (.is-extra).
const PHONE_SLOTS = 8;

type CardProps = { t: ShopText; onOpen: (o: Offer) => void; sym: string; perVb: number };

function OfferGroup({ group, forceExpanded, extras, first, ...card }: CardProps & { group: ShopGroup; forceExpanded: boolean; extras: Set<string>; first: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const isList = group.displayType === "expandableList";
  const showAll = !isList || expanded || forceExpanded;
  const offers = showAll ? group.offers : group.offers.slice(0, LIST_PREVIEW);

  return (
    <div className="fns-group">
      <div className="fns-group__grid">
        {offers.map((offer, i) => (
          <OfferCard key={offer.id} offer={offer} eager={first && i < 4} extra={extras.has(offer.id)} {...card} />
        ))}
      </div>
      {isList && !forceExpanded && group.offers.length > LIST_PREVIEW && (
        <button type="button" className="fns-pill-button" onClick={() => setExpanded((v) => !v)}>
          {expanded ? card.t.seeLess : card.t.seeAll}
        </button>
      )}
    </div>
  );
}

/** Filas que ocupa la sección con n columnas: da su alto casi exacto antes de dibujarla (content-visibility). */
function rowsFor(groups: ShopGroup[], n: number, isExtra?: (o: Offer) => boolean): number {
  let rows = 0;
  for (const g of groups) {
    const list = g.displayType === "expandableList" ? g.offers.slice(0, LIST_PREVIEW) : g.offers;
    const cells = list.reduce((sum, o) => sum + (isExtra?.(o) ? 0 : Math.min(o.cols, n)), 0);
    rows += Math.ceil(cells / n);
  }
  return rows;
}

function ShopSection({ section, filtering, first, ...card }: CardProps & { section: Section; filtering: boolean; first: boolean }) {
  const [open, setOpen] = useState(false);
  const { groups } = section;
  const { extras, total, size } = useMemo(() => {
    const extras = new Set<string>();
    let slots = 0, total = 0;
    for (const g of groups) {
      // Las listas (pistas) ya tienen su propio «Ver todo».
      const list = g.displayType === "expandableList";
      for (const o of g.offers) {
        total++;
        const w = Math.min(o.cols, 2);
        if (!list && slots + w > PHONE_SLOTS) { extras.add(o.id); slots = PHONE_SLOTS; } else if (!list) slots += w;
      }
    }
    if (extras.size < 3) extras.clear(); // por uno o dos no vale la pena un botón
    const size = {
      "--r2": rowsFor(groups, 2, (o) => extras.has(o.id)), "--r3": rowsFor(groups, 3), "--r4": rowsFor(groups, 4),
    } as CSSProperties;
    return { extras, total, size };
  }, [groups]);
  const cut = extras.size > 0 && !open && !filtering;

  return (
    <section id={section.domId} style={size} aria-labelledby={`${section.domId}-title`}
      className={`fns-section${isSpooky(section) ? " is-season" : ""}${cut ? " is-cut" : ""}`}>
      <h2 id={`${section.domId}-title`} className="fns-section__title">
        <Slanted text={section.name} />
      </h2>
      {section.subtitle && (
        <p className="fns-section__subtitle">
          <Slanted text={section.subtitle} />
        </p>
      )}
      <div className="fns-section__groups">
        {groups.map((group, i) => (
          <OfferGroup key={group.id} group={group} forceExpanded={filtering} extras={extras} first={first && i === 0} {...card} />
        ))}
      </div>
      {cut && (
        <button type="button" className="fns-pill-button fns-section__more" onClick={() => setOpen(true)}>
          {card.t.seeAllOf(total)}
        </button>
      )}
    </section>
  );
}

export default memo(ShopSection);
