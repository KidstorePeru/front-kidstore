import ComplaintsPageClient from "@/components/complaints/ComplaintsPageClient";
import { pageMetadata } from "@/lib/seo";

// Libro de Reclamaciones virtual (Código de Protección y Defensa del Consumidor, art. 150 y 151).
export const metadata = pageMetadata({
  title: "Libro de Reclamaciones — KidStore",
  description: "Registra un reclamo o una queja sobre tu compra en KidStore. Recibes una copia al instante y te respondemos en un máximo de 15 días hábiles.",
  path: "/libro-de-reclamaciones",
});

export default function LibroDeReclamacionesPage() {
  return <ComplaintsPageClient />;
}
