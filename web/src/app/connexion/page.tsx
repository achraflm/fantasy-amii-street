import type { Metadata } from "next";
import { Suspense } from "react";
import Ready from "@/components/Ready";
import LoginScreen from "@/screens/LoginScreen";

export const metadata: Metadata = { title: "Connexion" };

export default function Page() {
  return (
    <Ready>
      <Suspense fallback={null}>
        <LoginScreen />
      </Suspense>
    </Ready>
  );
}
