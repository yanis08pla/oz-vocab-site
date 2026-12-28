import type { Metadata } from "next";
import { BackLink } from "@/components/ui/back-link";
import { PageHeader } from "@/components/ui/page-header";
import { GameLinks } from "@/modules/games/game-links";

export const metadata: Metadata = { title: "Les jeux" };

export default function GamesPage() {
  return (
    <>
      <BackLink href="/review">Retour à Réviser</BackLink>
      <PageHeader title="Les jeux" description="Quelques minutes suffisent. Les jeux ne changent pas tes dates de révision." />
      <GameLinks />
    </>
  );
}
