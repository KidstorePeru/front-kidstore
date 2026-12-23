// Aviso del Libro de Reclamaciones para la web (Anexo III del reglamento: las palabras «Libro de Reclamaciones» en
// celeste sobre blanco y un libro abierto). Dibujo propio. Se ve igual en tema claro y oscuro.
export function BookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 64" className={className} aria-hidden="true">
      <path d="M8 55 20 22 60 34 100 22 112 55 66 58q-6 4-12 0Z" fill="#5C6B94" />
      <path d="M60 57V20C48 8 32 8 23 13L13 50c14-5 34-4 47 7Z" fill="#F4F6FA" stroke="#A9B2C6" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M60 57V20C72 8 88 8 97 13l10 37c-14-5-34-4-47 7Z" fill="#FFFFFF" stroke="#A9B2C6" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M60 20c-3 10-3 26 0 37 3-11 3-27 0-37Z" fill="#CBD2E1" />
      <path d="M28 21c9-3 18-2 26 4M26 29c10-3 20-2 28 4M24 37c11-3 22-2 30 4M92 21c-9-3-18-2-26 4M94 29c-10-3-20-2-28 4M96 37c-11-3-22-2-30 4" fill="none" stroke="#D3D9E6" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export default function BookNotice({ big = false }: { big?: boolean }) {
  return (
    <span className={`inline-flex flex-col items-center rounded-lg text-center ${big ? "px-6 py-4 gap-2" : "px-4 py-2.5 gap-1"}`}
      style={{ background: "#FFFFFF", border: "1px solid #171B2A" }}>
      <span className={`font-extrabold leading-[1.05] ${big ? "text-[22px]" : "text-[14px]"}`} style={{ color: "#0077C8" }}>
        Libro de<br />Reclamaciones
      </span>
      <BookIcon className={big ? "w-28 h-auto" : "w-16 h-auto"} />
    </span>
  );
}
