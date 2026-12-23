import { DocEditPage } from "@/components/trade/pages";

export default function Page({ params }: { params: { id: string } }) {
  return <DocEditPage kind="sale" id={params.id} />;
}
