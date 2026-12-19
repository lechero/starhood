import type { StarMass } from './types';

export const SOL_OORT_INNER_AU = 2_000;
export const SOL_OORT_OUTER_AU = 100_000;
export const HELIOPAUSE_AU = 120;
/** Wind bubbles would usually be smaller than a pixel on the neighbourhood map. */
export const WIND_ENLARGEMENT = 200;

// Illustrative wind models, in AU. See docs/stellar-shells.md for the
// assumptions and alternative scenarios. Never infer wind from stellar mass.
const WIND_MODELS = new Map([
  // Mesquita et al. (2022), https://arxiv.org/abs/2110.13712, table 3.
  ['gj-15-a', 240], ['gj-273', 12], ['gj-338-b', 52], ['gj-411', 6], ['gj-887', 18],
  // Mesquita et al. (2021), https://arxiv.org/abs/2105.09251, table 2, case A.
  ['gj-436', 33],
  // https://academic.oup.com/mnras/article/515/1/1218/6608871, table 1.
  ['proxima-cen', 75], ['au-mic', 980],
]);

/**
 * Scale a hypothetical cloud like a tidal radius in a common Galactic field
 * (https://academic.oup.com/mnras/article/473/4/5432/4562621, eq. 1).
 * The wind boundary depends on wind and ambient pressure independently of mass.
 */
export function stellarShells(id: string, mass: StarMass | null) {
  const sol = id === 'sol';
  const wind = WIND_MODELS.get(id);
  const scale = sol || !mass ? 1 : Math.cbrt(mass.solar);
  return {
    innerAu: SOL_OORT_INNER_AU * scale,
    outerAu: SOL_OORT_OUTER_AU * scale,
    cloudReference: !sol && !mass,
    windAu: wind ?? HELIOPAUSE_AU,
    windReference: !sol && wind === undefined,
  };
}
