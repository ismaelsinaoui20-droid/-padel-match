/**
 * Transforme les évènements de molette en « un geste = un pas » (-1, 0 ou +1).
 *
 * Les appareils n'envoient pas tous la même chose :
 *  - une souris classique sous Chrome : un gros cran (≈100 px) ;
 *  - Firefox : des « lignes » (deltaMode 1), soit 3 à chaque cran ;
 *  - un pavé tactile : une pluie de très petites valeurs, puis de l'inertie pendant près d'une seconde.
 * On convertit tout en pixels, on additionne les petites valeurs jusqu'à un seuil, on déclenche une seule
 * fois, puis on ignore le reste du geste (inertie comprise) jusqu'à ce que la molette se taise.
 */
export function createWheelGesture({
  threshold = 40,
  quietMs = 160,
  cooldownMs = 450,
}: { threshold?: number; quietMs?: number; cooldownMs?: number } = {}) {
  let last = 0;
  let acc = 0;
  let armed = true;
  let lastTrigger = -Infinity;
  let prevAbs = 0;

  return (e: { deltaY: number; deltaMode: number }, now: number, pageHeight: number): -1 | 0 | 1 => {
    // deltaMode : 0 = pixels, 1 = lignes, 2 = pages
    const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * pageHeight : e.deltaY;

    const abs = Math.abs(px);

    if (now - last > quietMs) {
      // Un silence = un nouveau geste.
      acc = 0;
      armed = true;
    } else if (!armed && now - lastTrigger > cooldownMs && abs >= 12 && abs > prevAbs * 1.6) {
      // Un nouveau coup franc alors que l'inertie du geste précédent dure encore : on n'attend pas la fin.
      acc = 0;
      armed = true;
    }
    last = now;
    prevAbs = abs;

    if (!armed) return 0;
    acc += px;
    if (Math.abs(acc) < threshold) return 0;

    armed = false;
    lastTrigger = now;
    return acc > 0 ? 1 : -1;
  };
}
