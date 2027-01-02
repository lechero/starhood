# Explorer Solar System orbits

Explorer computes all 40 orbits offline. The Sun is the origin. Each moon's position is relative to
the centre of its host. The body, path and info panel share a right-handed J2000 ecliptic frame.
Logarithmic distances and enlarged moon systems change the apparent spacing while preserving each
orbit's plane and direction.

**Uranus** orbits the Sun close to the ecliptic, at about 0.77°. Its [axial tilt of 97.77°](https://science.nasa.gov/uranus/facts/)
is measured from its own orbit normal. Its five large moons follow its nearly vertical equator.
Angles above 90° indicate motion opposite to the chosen reference pole. A moon can therefore be
prograde relative to Uranus and retrograde relative to the ecliptic. Miranda's orbit also tilts
about 4.4° from the equator and its node precesses.

## Sources and limits

| Bodies | Model |
| --- | --- |
| Eight planets and Pluto | [JPL approximate planetary elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html) and rates for 1800–2050. The Earth row tracks the Earth–Moon barycentre. Pluto uses the historical Standish row. |
| Earth's Moon, the 20 listed moons of Mars through Neptune, and Charon | A precessing ellipse fitted to [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) every 17 days from J2000 through 2050. |
| Ceres, Haumea, Makemake, Eris, Sedna and Halley | Heliocentric Horizons elements at JD 2461406.5 TDB (1 January 2027). These describe the instantaneous ellipse. Planetary perturbations change it over time, especially around comet returns. |
| Encke, Churyumov–Gerasimenko and Bernardinelli–Bernstein | Horizons elements of comets 2P, 67P and C/2014 UN271 for 26 December 2026, in `comets.ts`. The third is drawn with an eccentricity of 0.999, which at these distances is the same as its own. Uncharted only. |
| The twelve other comets, and the places with buoys in the Kuiper belt | Made up, in `comets.ts` and `far-reaches.ts`. The comets fall in on orbits with an eccentricity of 0.999. The places go round where the real districts are. Uncharted only. |
| Dysnomia | [Holler et al. (2021), Table 2](https://arxiv.org/pdf/2009.13733#page=8), combined solution at JD 2453979. Rotate the pole and periapsis direction from equatorial to ecliptic J2000. Mean anomaly is mean longitude minus longitude of periapsis. |
| Hiʻiaka and Namaka | [Proudfoot et al. (2024), Table 2](https://arxiv.org/pdf/2403.12782#page=8), preferred HST solution at JD 2454615. Mean periods from [Ragozzine & Brown (2009)](https://doi.org/10.1088/0004-6256/137/6/4766). Haumea's shape and mutual perturbations make long-term phases particularly uncertain. |

The fits use the parent's spin axis, except for Earth's Moon (ecliptic) and Deimos
([local Laplace pole](https://ssd.jpl.nasa.gov/sats/elem/), RA 316.6°, Dec 53.5°).
Parent poles are held fixed. Neptune's includes the periodic correction at the fit epoch.
Pluto's published positive pole already points along its spin, so the catalog stores its opposite
pole with a negative rotation period to match the convention used by the renderer.

The generator rotates the Horizons orbital pole and periapsis into these frames. It fits the dominant
precession of the inclination and eccentricity vectors, unwraps the mean longitude, and fits the
physical radius. Mimas, Tethys and Miranda also have a slow periodic correction. The lunar model
fits three [leading perturbations](https://stjarnhimlen.se/comp/ppcomp.html) to the phase.
The catalog stores the rate of mean anomaly about the moving periapsis. The displayed sidereal
period includes the motion of the periapsis and node. The UTC clock uses a fixed 69.184-second
offset for the Horizons epoch, neglecting leap-second changes and millisecond TDB variations.

## Validation

The audit compared parent-relative positions for 37 bodies with geometric Horizons vectors on
11 dates spanning 2000–2050. The largest sampled angular difference was 0.99° for Mimas.
The five Uranian moons were each within 0.10° on 21 February 2027 at 22:24 UTC.
Errors at other dates and in distances can differ. The other three moons use
published orbit solutions. The model omits full gravitational interactions and light-time corrections.

The offline regression fixture in `src/lib/astro/horizons.test.json` contains independent
[Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) VECTORS results. Use geometric
states, KM-D, ICRF, ECLIPTIC, table 2 at TDB JDs 2455197.5, 2461458.433333333 and 2466154.5.
Keep the three position vectors in km and the normalized cross product of position and velocity
at the middle date. The fixture uses targets 199 through 999 in steps of 100 for the planets and
Pluto, and the target codes in the generator for everything else. Centres are 500@10 for
heliocentric orbits and 500@ the parent body's code for moons. The tests also check the rendered
path normals on both scales, the literature poles, and sidereal periods.

## Refreshing the fits

Run from the repository root with project dependencies installed. Only regeneration requires
Python 3, NumPy and curl. The generator makes serial requests, caches the responses in the supplied
directory and writes `src/data/horizons.json`. Use a fresh cache to pick up newer JPL solutions.
Refit after changing a parent pole or the local frame convention. Keep the validation vectors
independent of the fit.

```sh
python3 scripts/sol-orbits.py "$(mktemp -d)"
pnpm exec vitest run src/lib/astro
```
