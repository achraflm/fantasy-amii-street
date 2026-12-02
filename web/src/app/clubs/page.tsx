import type { Metadata } from "next";
import Ready from "@/components/Ready";
import ClubsScreen from "@/screens/ClubsScreen";

export const metadata: Metadata = { title: "Équipes" };

export default function Page() {
  return (
    <Ready>
      <ClubsScreen />
    </Ready>
  );
}
