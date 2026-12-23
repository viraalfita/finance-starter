import { DocListPage } from "@/components/trade/pages";

export default function Page({ searchParams }: { searchParams: { bulan?: string; status?: string } }) {
  return <DocListPage kind="purchase" searchParams={searchParams} />;
}
