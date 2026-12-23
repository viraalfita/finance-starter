import { DocEditPage } from "@/components/trade/pages";

export default function Page({ params }: { params: { id: string } }) {
  return <DocEditPage kind="purchase" id={params.id} />;
}
