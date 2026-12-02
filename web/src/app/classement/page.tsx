import type { Metadata } from "next";
import Ready from "@/components/Ready";
import LeaderboardScreen from "@/screens/LeaderboardScreen";

export const metadata: Metadata = { title: "Classement" };

export default function Page() {
  return (
    <Ready>
      <LeaderboardScreen />
    </Ready>
  );
}
