// Calculs CVC faits par le code, sans IA.
const f = (x: number, d = 2) => x.toFixed(d).replace(".", ",");

const AIDE = `Calculs disponibles :
- calcul débit <puissance kW> <ΔT K>
- calcul air <débit m³/h> <ΔT K>
- calcul pdc <débit m³/h> <diamètre intérieur mm> <longueur m>
- calcul vase <volume installation L> <température max 40 à 90, par 10> <gonflage bar> <pression finale bar>
- calcul ecs <volume L> <ΔT K> <durée h>`;

export function calcul(text: string): string | null {
  const m = text.trim().match(/^calcul(?:\s+(d[ée]bit|air|pdc|vase|ecs))?((?:\s+\d+(?:[.,]\d+)?)*)[\s.]*$/i);
  if (!m) return null;
  const type = (m[1] ?? "").toLowerCase().replace("é", "e");
  const v = m[2].trim().split(/\s+/).filter(Boolean).map(x => Number(x.replace(",", ".")));
  const needed: Record<string, number> = { debit: 2, air: 2, pdc: 3, vase: 4, ecs: 3 };
  if (!type || v.length !== needed[type] || v.some(x => x <= 0)) return AIDE;
  const [a, b, c, d] = v;

  if (type === "debit")
    return `Débit d'eau = P / (1,163 × ΔT) = ${f(a)} / (1,163 × ${f(b, 1)}) = ${f(a / (1.163 * b))} m³/h\nHypothèse : eau pure, sans glycol.`;
  if (type === "air")
    return `Puissance sensible = 0,34 × q × ΔT = 0,34 × ${f(a, 0)} × ${f(b, 1)} = ${f(0.34 * a * b, 0)} W\nHypothèse : air aux conditions courantes.`;
  if (type === "ecs")
    return `Puissance utile = 1,163 × V × ΔT / durée = ${f((1.163 * a * b) / (1000 * c))} kW\nHors pertes de stockage et de bouclage.`;

  if (type === "pdc") {
    const D = b / 1000;
    const vitesse = a / 3600 / ((Math.PI * D * D) / 4);
    const Re = (vitesse * D) / 0.554e-6;
    const lambda = Re < 2300 ? 64 / Re : 0.25 / Math.log10(0.045 / b / 3.7 + 5.74 / Re ** 0.9) ** 2;
    const lineique = (lambda / D) * ((988 * vitesse * vitesse) / 2);
    return `Vitesse : ${f(vitesse)} m/s ; Reynolds : ${f(Re, 0)}
Perte linéique : ${f(lineique, 0)} Pa/m ; sur ${f(c, 1)} m : ${f((lineique * c) / 1000)} kPa
Hypothèses : eau à 50 °C, acier (rugosité 0,045 mm), Darcy-Weisbach et Swamee-Jain, hors pertes singulières.${Re >= 2300 && Re < 4000 ? "\n⚠️ Régime de transition : résultat incertain." : ""}`;
  }

  const e = ({ 40: 0.0079, 50: 0.0121, 60: 0.0171, 70: 0.0227, 80: 0.029, 90: 0.0359 } as Record<number, number>)[b];
  if (!e || d <= c) return AIDE;
  const ve = a * e;
  const vr = Math.max(3, a * 0.005);
  const vn = ((ve + vr) * (d + 1)) / (d - c);
  return `Dilatation : ${f(ve, 1)} L ; réserve : ${f(vr, 1)} L
Volume minimal du vase = (Ve + Vr) × (Pf + 1) / (Pf − P0) = ${f(vn, 1)} L
Hypothèses : eau sans glycol, pressions relatives, méthode type NF EN 12828. Prendre la taille commerciale supérieure et vérifier P0 selon la hauteur statique.`;
}
