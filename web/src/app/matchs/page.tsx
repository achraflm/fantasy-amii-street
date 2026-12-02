import type { Metadata } from "next";
import Ready from "@/components/Ready";
import MatchesScreen from "@/screens/MatchesScreen";

export const metadata: Metadata = { title: "Matchs" };

export default function Page() {
  return (
    <Ready>
      <MatchesScreen />
    </Ready>
  );
}
