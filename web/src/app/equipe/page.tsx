import type { Metadata } from "next";
import Ready from "@/components/Ready";
import TeamScreen from "@/screens/TeamScreen";

export const metadata: Metadata = { title: "Mon équipe" };

export default function Page() {
  return (
    <Ready>
      <TeamScreen />
    </Ready>
  );
}
