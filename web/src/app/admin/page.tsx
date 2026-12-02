import type { Metadata } from "next";
import Ready from "@/components/Ready";
import AdminScreen from "@/screens/AdminScreen";

export const metadata: Metadata = { title: "Espace organisateur" };

export default function Page() {
  return (
    <Ready>
      <AdminScreen />
    </Ready>
  );
}
