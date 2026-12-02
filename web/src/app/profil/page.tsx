import type { Metadata } from "next";
import Ready from "@/components/Ready";
import ProfileScreen from "@/screens/ProfileScreen";

export const metadata: Metadata = { title: "Profil" };

export default function Page() {
  return (
    <Ready>
      <ProfileScreen />
    </Ready>
  );
}
