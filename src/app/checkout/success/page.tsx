import { redirect } from "next/navigation";

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ _ptxn?: string }>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams({ paid: "1" });
  if (params._ptxn) query.set("_ptxn", params._ptxn);
  redirect(`/welcome?${query.toString()}`);
}
