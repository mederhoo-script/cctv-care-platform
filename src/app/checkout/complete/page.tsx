import { CheckoutComplete } from "@/components/checkout/checkout-complete";

export default async function CheckoutCompletePage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const params = await searchParams;
  return <CheckoutComplete orderNumber={params.order || null} />;
}
