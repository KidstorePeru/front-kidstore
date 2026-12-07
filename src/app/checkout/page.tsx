import CheckoutPageClient from "@/components/checkout/CheckoutPageClient";

export const metadata = {
  title: "Finalizar compra — KidStore",
  description: "Completa tu compra de forma segura. Entrega digital rápida.",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return <CheckoutPageClient />;
}
