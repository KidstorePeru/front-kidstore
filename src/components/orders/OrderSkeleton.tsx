import { whatsappLink } from "@/config/site";
import styles from "./chat/chat.module.css";

// La página del pedido mientras carga, con sus mismas medidas: al llegar los datos nada salta de sitio. Sale ya dibujada
// del servidor (page.tsx), así que aquí no puede haber nada que dependa del navegador.
const B = "block rounded-md bg-line-soft";

/** «Qué sigue»: icono, a quién le toca, título y explicación. */
export function StepBones() {
  return (
    <div className="panel p-4 lg:p-5">
      <div className="flex animate-pulse items-start gap-3">
        <span className={`${B} h-11 w-11 flex-shrink-0 !rounded-xl`} />
        <span className="flex-1 pt-0.5">
          <span className={`${B} h-3 w-32`} />
          <span className={`${B} mt-2.5 h-4 w-[88%]`} />
          <span className={`${B} mt-3.5 h-3 w-full`} /><span className={`${B} mt-2.5 h-3 w-[94%]`} /><span className={`${B} mt-2.5 h-3 w-1/2`} />
        </span>
      </div>
      <span className={`${B} mt-4 h-[46px] w-full animate-pulse !rounded-xl`} />
    </div>
  );
}

/** Mensajes del chat. */
export function ChatBones() {
  return (
    <div aria-hidden className="relative flex h-full animate-pulse flex-col justify-end gap-3 overflow-hidden pb-4">
      {["w-[78%] h-[74px]", "w-[52%] h-12 self-end !bg-primary-soft", "w-[66%] h-[58px]", "w-[40%] h-12 self-end !bg-primary-soft"].map((w, i) => <span key={i} className={`flex-shrink-0 rounded-2xl border border-line-soft bg-card ${w}`} />)}
    </div>
  );
}

export default function OrderSkeleton({ EN = false }: { EN?: boolean }) {
  return (
    <div role="status" className="mx-auto grid w-full max-w-[720px] grid-cols-1 items-start gap-3 lg:max-w-[1160px] lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_auto_1fr] lg:gap-5">
      <span className="sr-only">{EN ? "Loading your order…" : "Cargando tu pedido…"}</span>
      {/* En qué va: barra en el celular, pasos en la computadora */}
      <div className="panel p-4 lg:col-start-2 lg:p-5">
        <div className="animate-pulse">
          <span className="flex items-center justify-between gap-3"><span className={`${B} h-6 w-36`} /><span className={`${B} h-6 w-32 !rounded-full`} /></span>
          <span className="mt-3.5 flex gap-1.5 lg:hidden">{[0, 1, 2, 3].map((i) => <span key={i} className={`${B} h-1.5 flex-1`} />)}</span>
          <span className={`${B} mt-3 h-3.5 w-48 lg:w-36`} />
          <span className="mt-[30px] hidden space-y-[22px] lg:block">{[0, 1, 2, 3].map((i) => (
            <span key={i} className="flex gap-3"><span className={`${B} h-6 w-6 flex-shrink-0 !rounded-full`} /><span className="flex-1"><span className={`${B} h-3.5 w-40`} />{i < 2 && <span className={`${B} mt-2 h-3 w-20`} />}</span></span>
          ))}</span>
        </div>
      </div>
      <div className="lg:col-start-2"><StepBones /></div>
      <div className="panel flex h-[clamp(400px,calc(100dvh-340px),620px)] min-w-0 flex-col overflow-hidden lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:h-[max(460px,calc(100dvh-147px))]">
        <div className="flex h-[65px] flex-shrink-0 animate-pulse items-center gap-3 border-b border-line px-3 sm:px-4">
          <span className={`${B} h-[42px] w-[42px] !rounded-full`} /><span><span className={`${B} h-4 w-36`} /><span className={`${B} mt-2 h-3 w-44`} /></span>
        </div>
        <div className={`min-h-0 flex-1 px-3 sm:px-5 ${styles.paper}`}><ChatBones /></div>
        <div className="flex flex-shrink-0 items-center gap-2 border-t border-line p-2.5 sm:p-3"><span className={`${B} mx-1.5 h-8 w-8 animate-pulse`} /><span className={`${B} h-[46px] flex-1 animate-pulse !rounded-xl`} /><span className={`${B} h-[46px] w-[46px] animate-pulse !rounded-xl`} /></div>
      </div>
      <div className="panel flex h-[60px] items-center px-4 lg:col-start-2 lg:h-40 lg:items-start lg:p-5"><span className={`${B} h-4 w-32 animate-pulse`} /></div>
    </div>
  );
}

/** Sin JavaScript la página no puede traer el pedido: al menos se dice por dónde seguir. */
export function NoScript() {
  return (
    <noscript>
      <p className="mx-auto mb-3 max-w-[720px] rounded-xl bg-warn-soft p-4 text-sm text-ink lg:max-w-[1160px]">
        Para ver tu pedido, activa JavaScript en tu navegador o <a href={whatsappLink("Hola! Quiero saber cómo va mi pedido de KidStore.")} rel="noreferrer" className="font-semibold underline">escríbenos por WhatsApp</a>.
      </p>
    </noscript>
  );
}
