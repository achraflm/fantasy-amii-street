/**
 * Logo officiel Arti Street League (public/brand/logo.webp, fond transparent).
 * `banner` : grand format pour l'accueil, posé sur un panneau de verre éclairé par ses propres couleurs.
 */
export default function Logo({ variant = "mark", className = "" }: { variant?: "mark" | "banner"; className?: string }) {
  if (variant === "mark") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- petit fichier statique, pas besoin d'optimisation
      <img src="/brand/logo.webp" alt="Arti Street League" width={977} height={278} className={`h-10 w-auto ${className}`} />
    );
  }
  return (
    <div className={`glass relative overflow-hidden ${className}`}>
      {/* le logo agrandi et flouté sert de lumière colorée derrière lui-même */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.webp" alt="" aria-hidden className="absolute inset-0 size-full scale-150 object-cover opacity-45 blur-3xl saturate-150" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/logo.webp"
        alt="Arti Street League"
        width={977}
        height={278}
        className="logo-float relative mx-auto block h-auto w-full max-w-[520px] px-4 py-5"
      />
    </div>
  );
}
