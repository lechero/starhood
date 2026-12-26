# The Galaxy view

Zoom out of any system and keep going. The planets give way to the neighbouring stars, and the stars to the
Milky Way: first the Local Bubble, then the Orion Arm, then the whole disc with its bar, its arms and its
satellite galaxies. It is one continuous view, so nothing is swapped on the way out. It does not end there
either: past the satellites come [the other galaxies](universe.md), out to the edge of what can be seen.

- **Getting there.** Scroll, pinch or drag the ruler on the right. The ruler runs from close-up at the top
  to the observable universe at the bottom. Choose a named stop for a guided move, or open the view radius
  for the full list of presets. A wheel or pinch takes over mid-zoom. Dragging the sky takes over the turn.
- **Known** shows catalogued stars, landmarks and the measured stretches of the arms. **Known + model**
  adds the illustrative sky, neighbouring stellar shells, inferred arms, galactic guides and modelled light.
  The switch preserves the camera and selection. Planetary orbits, belts and solar wind have their own layers.
- **Distance rings** measure from Sol by default on the home map. Pick a body, neighbouring star or landmark
  to measure from it. The rings follow the camera's change of plane. In light-time mode, dotted rings
  around a selected body show its surroundings alongside the fainter rings from the star. The **Distance rings**
  switch in **Layers** controls rings across the entire trip. In a compressed
  planetary view the rings use the local scale of the selected planet out to its distance from the star.
  Enlarged planets and moon orbits remain map symbols.
- **Landmarks.** The list on the left holds more than eighty places, grouped from the Sun's surroundings
  outward. Pick one in the list and the view glides over to it; pick its dot on the map and its card opens
  with the distance, where that distance comes from, and a button to centre the view there.
- **Layers.** Spiral arms, landmarks, names, distance rings, and the guides (the Sun's orbit, the Local Bubble
  and the Radcliffe Wave) each have a switch.
- **Going home.** Zooming back in from the full disc retraces the path to the system. After centring on a
  landmark, choose a preset or use **Reset view** to leave it. The arrow at the top of the list also returns
  to the system the view started from.

## What is measured and what is not

Nobody has seen the Milky Way from outside, and dust hides most of its far side from us. The view keeps the
two kinds of knowledge apart.

| On the map                         | What it is                                                                   | How well it is known |
| ---------------------------------- | ---------------------------------------------------------------------------- | -------------------- |
| Solid arm lines                    | Spirals fitted to the parallaxes of about 200 masers in star-forming regions | Measured             |
| Dashed arm lines                   | The joins between those fits, and everything beyond the centre               | Inferred             |
| Landmark dots                      | Catalogued positions and distances                                           | Measured, some contested |
| Local Bubble                       | A sphere of 170 pc. The real cavity is lopsided                              | A sketch             |
| Radcliffe Wave                     | A curve through seven of its clouds                                          | Measured clouds, drawn curve |
| Sun's orbit                        | A circle of 8.15 kpc. The real path wanders in and out and bobs through the plane | A sketch        |
| Painted disc and star points       | A model of where the light is. No star in it is a real star                  | Illustrative         |
| Satellite galaxies                 | Real positions and distances, with a puff of points for each                 | Positions measured, shapes illustrative |

The key at the bottom of the view and the note under the list say the same in fewer words.

## The frame (`src/lib/astro/galaxy.ts`)

Every system in Starhood is drawn in axes parallel to Sol's J2000 ecliptic. The Galaxy is placed in that frame
through the IAU galactic axes (Hipparcos and Tycho Catalogues, vol. 1, eq. 1.5.11), which tilt the galactic
plane 60.2° to the ecliptic. As the view leaves the catalogued stars, the camera's pole turns from ecliptic
north to galactic north, so the disc ends up lying flat however the system was being looked at.

| Quantity                          | Value            | Source |
| --------------------------------- | ---------------- | ------ |
| Sun to the centre, R₀             | 8.15 ± 0.15 kpc  | Reid et al. 2019. GRAVITY measures 8.18 to 8.28 kpc from the star S2 |
| Sun's speed round the centre      | 236 km/s         | Reid et al. 2019 |
| One lap                           | about 212 million years | 2π R₀ at that speed |
| Sun's height above the midplane   | 20.8 ± 0.3 pc    | Bennett & Bovy 2019 |
| The centre                        | Sagittarius A*, l = 359.944°, b = −0.046° | Reid & Brunthaler 2004 |

The arm fits assume R₀ = 8.15 kpc, so the model does too; mixing in another value would shift the arms against
the landmarks.

The galactic frame was defined in 1958 with the Sun in its plane and the centre at l = 0, b = 0. Both are
slightly off: the black hole is 0.06° from that point, and the Sun rides 20.8 pc above the midplane. The disc
is therefore turned a tenth of a degree from the galactic plane, which puts Sagittarius A* exactly at its
centre and the Sun at its height. `fromDisc` and `toDisc` carry that turn.

Positions in the disc are given the way arm fits are published: radius R from the centre in kiloparsecs, and
azimuth β in degrees, zero on the line from the centre to the Sun and growing the way the disc turns.

## The arms (`src/data/galaxy-arms.ts`)

Each arm is a chain of points along a logarithmic spiral, and each stretch of the chain says whether it was
measured. The measured stretches are the fits of [Reid et al. 2019](https://arxiv.org/abs/1910.03357), table 2:
a spiral with a kink, ln(R / R_kink) = −(β − β_kink) · tan ψ, with one pitch angle ψ on each side of the kink.

| Arm                 | β range   | Kink β | R at kink (kpc) | Pitch inside, outside |
| ------------------- | --------- | -----: | --------------: | --------------------- |
| 3 kpc (near)        | 15 to 18  | 15     | 3.52            | −4.2°                 |
| Norma               | 5 to 54   | 18     | 4.46            | −1.0°, 19.5°          |
| Scutum–Centaurus    | 0 to 104  | 23     | 4.91            | 14.1°, 12.1°          |
| Sagittarius–Carina  | 2 to 97   | 24     | 6.04            | 17.1°, 1.0°           |
| Local (Orion)       | −8 to 34  | 9      | 8.26            | 11.4°                 |
| Perseus             | −23 to 115 | 40    | 8.87            | 10.3°, 8.7°           |
| Outer               | −16 to 71 | 18     | 12.24           | 3.0°, 9.4°            |

An arm is drawn as a band whose width grows outward as that paper finds, 336 pc at the Sun's radius plus 36 pc
for each kiloparsec beyond it.

Everything else is joined up the way the same paper sketches it, and is flagged as not measured:

- Norma winds behind the centre and comes back round as the Outer arm.
- Scutum–Centaurus winds out to the Outer Scutum–Centaurus arm, through the one parallax there is from beyond
  the centre: the maser G007.47+00.05, 20.4 kpc from the Sun
  ([Sanna et al. 2017](https://arxiv.org/abs/1710.06489)).
- Sagittarius opens into Carina. The fourth-quadrant arms are pinned where their tangents are seen on the sky,
  at l = 337.0°, 327.5°, 306.1° and 285.6°. A test checks that each centreline meets its tangent.
- The far 3 kpc arm is known only from the motion of its gas (Dame & Thaddeus 2008).

**Our arm.** The Sun sits near the inner edge of the Local Arm, which this map calls the Orion Arm. Maser
parallaxes (Xu et al. 2013, 2016) showed it to be a real arm segment with a pitch near 11°, not a small spur,
and Gaia's young stars carry it at least 4 kpc behind the Sun (Poggio et al. 2021). A bridge of masers leaves
it toward the Sagittarius arm; that spur is drawn dashed.

## Near the Sun

- **Local Bubble.** A cavity of hot, thin gas round the Sun, blown by supernovae over about 14 million years;
  the young clusters and clouds nearest us sit on its shell (Zucker et al. 2022). The shell is about 170 pc
  away on average but anywhere from 70 to more than 600 pc depending on the direction (O'Neill et al. 2024).
  The map draws three hoops of 170 pc.
- **Radcliffe Wave.** A chain of gas clouds 2.7 kpc long that undulates about 160 pc above and below the plane
  (Alves et al. 2020). It passes a few hundred parsecs from the Sun and holds much of the gas of the Orion
  Arm. The curve runs through Canis Major OB1, Monoceros R2, Orion A, Perseus, Cepheus, the North America
  Nebula and Cygnus X.

## The disc as a volume (`DiscModel`, `src/engine/galaxy-build.ts`)

The glow and the star points come from one model of where the light is. A web worker starts at a view
radius of eight light years, or when a galaxy preset is chosen. The camera turns gradually between 55 and
3,500 light years. The layer fades depend on distance, so loading a larger catalogue leaves the camera steady.

- **Old stars.** A disc that falls off exponentially with a scale length of 2.6 kpc (Bland-Hawthorn & Gerhard
  2016), thinned inside the bar's reach, with a bulge and a bar 5 kpc in half-length lying 30° from the line
  to the Sun, its near end at positive longitude (Wegg, Gerhard & Portail 2015).
- **Young stars and nebulae.** Gathered on the arm centrelines above, clumped along them, strongest in the ring
  beyond the bar's ends.
- **Dust.** Lanes on the inner edge of each arm and down the leading edges of the bar, which redden and dim
  the light behind them.
- **Warp.** The outer disc bends up toward l ≈ 90° and down on the other side, following the Cepheids
  (Chen et al. 2019): about 1 kpc at 16 kpc from the centre.

The model is sampled on a grid and used twice: packed into a map of the whole disc (and a finer one of the
4 kpc round the Sun) with one channel each for old stars, young stars, nebulae and dust, and as the odds for
scattering about 260,000 points. A denser sample within 480 pc of the Sun fills the transition to the Local Bubble.
The points fade with depth to keep distant stars out of close views. In a wide view the map carries the image and the points add sparkle; close in,
the points carry it. Half as many points are made on a small screen.

The disc is not a flat sheet. It is drawn as a slab 3 kpc deep on either side of the midplane, and each pixel
adds up the light and dust its line of sight passes through (`VOLUME_FRAGMENT` in `src/engine/galaxy.ts`, 56
steps a pixel, 32 on a small screen). The map says how much of each kind there is over a spot; how far it
stands off the midplane is each kind's own (`HEIGHTS` in `src/lib/astro/galaxy.ts`, scales of a sech² profile):

- **Thin and thick discs.** 300 pc and 900 pc, the thick one holding 12% of the stars over any spot (Jurić et
  al. 2008; Bland-Hawthorn & Gerhard 2016). Both stand half as tall again by 18 kpc, where the outer disc flares.
- **Young stars, nebulae and dust.** 75, 50 and 60 pc: they keep to the gas they formed in, which is why the
  arms are a thin bright layer inside a fatter, yellower one.
- **Bulge and bar.** The bulge has an exponential scale of 180 pc (Wegg & Gerhard 2013) and stands taller in two
  lobes along the bar, which is what makes it a peanut from the side. The long bar beyond it is as thin as the
  disc (Wegg, Gerhard & Portail 2015).
- **Dust in the middle.** Because the dust layer is thinner than the stars, a tilted view sees the near side of
  the bulge clear and the far side through the lane, and a view along the plane has a dark lane down the
  length of the disc. The lane follows the warp, so it runs neither dead straight nor dead centre.
- **Halo.** One point in a hundred, falling off as r⁻³ out to 60 kpc and squashed to 0.65 along the pole.
  They are there to show that the Galaxy does not end at the disc, not to count its stars.

The star points take their heights from the same scales, so points and glow agree from every side. Each
point is also dimmed and reddened by the dust between it and the eye (`DISC_STAR_VERTEX`: 8 stretches of its
line of sight, 5 on a small screen), read from the same map and layer as the glow. Without that the points
shine through lanes the glow is hidden by. The points read the map of the whole disc only, not the finer one
round the Sun.

From the side the Galaxy is a thin lens with the bulge swelling out of its middle, a dark lane along it, the
warp lifting one end and dropping the other, and the halo above and below. Two things are done for that view
(`EDGE_ON` in `src/engine/galaxy.ts`):

- **Exposure.** A line of sight along the plane passes through some fifty times the stars one from above
  does. Drawn alike, the disc from the side is a white bar with the lane lost in it. So from 17° above the
  plane down to the plane itself the light is turned down, to 12% for the glow and 56% for the points. It
  comes in between views of 8,000 and 30,000 light years: closer in, the camera is inside the disc.
- **Guides step aside.** The arm lines, the distance rings and the Sun's orbit all lie in the plane, and seen
  along it they are lines drawn across the lane. They fade out between 7° and 2° above it.

From inside the disc every line of sight runs through it on a slant, which lights the whole view evenly. In
views narrower than about 7,000 light years that haze is held down to a little over half, so it stays a
backdrop to the points and the landmarks.

Those points stand in for a few hundred billion stars. Their density follows the model; none of them is a
star from a catalogue. The stars of the [neighbourhood map](stellar-shells.md) fade between 85 and 1,300 light years of view
radius as their positions crowd together around the Sun.

## Landmarks (`src/data/galaxy-landmarks.ts`)

Each landmark has a galactic longitude and latitude, a distance, and the source of that distance. They are
grouped by how far out they belong, and each group is named only across the range of views where it can be
told apart: the Hyades and the Pleiades in a view of the Local Bubble, the Orion and Carina nebulae in a view
of the arms, globular clusters and the Magellanic Clouds in a view of the whole Galaxy.

| Kind                                 | Distances from |
| ------------------------------------ | -------------- |
| Open clusters                        | Hunt & Reffert 2023, from Gaia DR3 |
| Molecular clouds                     | Zucker et al. 2020, 2021, from the reddening of stars behind the dust |
| Star-forming regions                 | Reid et al. 2019, maser parallaxes |
| OB associations                      | de Zeeuw et al. 1999, Hipparcos |
| Bright stars                         | van Leeuwen 2007 (Hipparcos); Bailer-Jones et al. 2021 (Gaia) |
| Globular clusters                    | Baumgardt & Vasiliev 2021 |
| Satellite galaxies                   | Pace 2024, the Local Volume Database |

Where published distances disagree by more than their errors, the card says so and gives the range. Betelgeuse
(153 to 222 pc), Deneb, Westerlund 1 and the Gum Nebula are among them.

Two entries are not objects but places surveys looked: the Kepler field, whose planet hosts lie a median 780 pc
away toward Cygnus, and the microlensing planets, a median 6,300 pc away toward the bulge. They show why the
map of known planets is a cone and a line of sight, not a sphere.

## Known gaps

- The far side of the disc is drawn from symmetry and a single parallax. Whether the Galaxy has two main arms
  or four is not settled; the map draws the four of Reid et al. and gives Scutum–Centaurus and Perseus the
  most stars.
- The disc does not turn with the clock. One lap takes 212 million years, and the arms do not move with the
  stars in any case.
- The Local Bubble is drawn as a sphere and the Sun's orbit as a circle.
- The lane seen from the side is as dark as the dust that draws the lanes from above makes it, and the
  exposure for that view is set by eye. Neither is fitted to a picture of an edge-on spiral.
- The heights are one number for each kind of star. The real thick disc is shorter in radius than the thin
  one, the bulge's lobes are drawn by eye from the published shape, and the halo has no streams or satellites'
  debris in it.
- Landmarks are dots: their sizes are on the card, not drawn to scale. Nebulae and clusters have no pictures.
- Distances on landmark cards are from the Sun, also when the view started from another system.
