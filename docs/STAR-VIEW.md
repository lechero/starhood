# Past Sol

How the chart of [Uncharted](UNCHARTED.md) goes on past the last planet, out to every star within sixteen light-years. What a player can do there is in [the guide](UNCHARTED.md#past-sol), and the telescope in [The company](COMPANY.md#the-far-glass). This page is for whoever changes it.

## One picture, one scale

The wheel and the rail are those of the chart. Between 34 and 82 AU the far scene fades in over the chart, on the chart's own camera, with every planet on the same pixel in both. Past 82 AU the chart draws nothing, and only the far scene and the sky are left.

Up to Neptune the chart is true to 1 AU and closes up beyond it. That point, the **knee**, moves out as more comes into sight: 1 AU at Neptune, a ninth of the way at the edge of the solar wind, and nearly the whole picture from the Oort cloud on. So one law serves the whole way, and nothing has to jump. The line over the picture says what is at the edge, how long light takes there, and whether the picture is true to scale or closes up.

| Stop | Sees | Shown from |
| --- | --- | --- |
| Edge | 190 AU | The first call at Ceres, or the first trip into the belt |
| Cloud | 115,000 AU | A company of our own |
| Stars | 16 light-years | A company of our own |

The stops are only keys. The wheel goes all the way for everybody.

## What is measured, and what is made up

| What | Where it comes from |
| --- | --- |
| Planets, dwarf planets, moons and Halley | The orbits of the explorer, `src/data/sol.ts`, for the date of the game |
| Swift–Tuttle, Hale–Bopp and Hyakutake | Published elements, typed in by hand and rounded. Checked against [NASA's comet sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/cometfact.html) |
| The five probes that leave the Sun | Distance, direction and speed of one day, from [Heavens-Above](https://www.heavens-above.com/SolarEscape.aspx?lat=0). They go on in a straight line from there |
| The near stars and their planets | `src/data/near-stars.json`, out of our own star catalogue by `scripts/near-stars.ts`. The second and third suns of a system, and the lines with a story, are typed in `star-data.ts` |
| The figures of the sky | `src/data/bright-sky.ts`, typed in by hand to a minute of arc. They look the same from everywhere near the Sun |
| The edge of the solar wind | Its blunt end was measured by both Voyagers. The tail is a guess, and the card says so |
| The grains of the Kuiper belt and the Oort cloud | Drawn by chance, as thick as they are thought to be. Nobody has seen a body of the Oort cloud out there |
| The Milky Way | Painted by a shader: the plane, the bulge and the dust lanes are where they are, the detail is not |
| Planets round stars where none is known, every air, every sea, every name of a world | Made up, by the seed of the game. The card says so |

The size of a thing on the chart is not its size. The windows in the cards are honest: a star beside the edge of the Sun, or of Jupiter or Earth where that says more.

**Going there** is worked out from the best engine we own: a full tank, an empty hold, half of the fuel to go and half to stop.

## What it costs

On a production build at 1440 × 900, while the picture turns:

| View | Draw calls | Corners |
| --- | --- | --- |
| Sol | 105 | 1,530,000 |
| Edge | 14 | 73,000 |
| Cloud | 9 | 26,000 |
| Stars | 9 | 26,000 |

What moves by itself moves in the shaders. The names are elements of the page, and are laid out only in frames that are drawn. The far scene is fetched when the page has nothing else to do, so the first picture of the game does not wait for it.

With reduced motion nothing twinkles, the figures of the sky are there or gone, and the line to a star does not run.

## Where to edit

| What | File |
| --- | --- |
| The scale, the stops, and how a distance is said | `src/lib/uncharted/star-scale.ts` |
| Worlds, comets, probes and the bubble, by the day | `src/lib/uncharted/star-places.ts` |
| The near stars, and what we say of them | `src/lib/uncharted/star-data.ts` |
| The cards, and the years it takes | `src/lib/uncharted/star-cards.ts` |
| The telescope, the probe and the keel | `src/lib/uncharted/star-work.ts` |
| The far scene | `src/engine/uncharted/star-view.ts`, and `star-faces.ts` for the windows in the cards |
| The sky behind everything, near and far | `src/engine/real-sky.ts` |
| How the chart hands over | `src/engine/beyond.ts`. `ship-view.ts` calls it |
| Names, scale line and cards on the page | `StarView.tsx`, `star-view.css` |
| The telescope on the company's page and on the cards | `StarDesk.tsx`, `star-desk.css` |

Only the game uses the far scene and this sky. The other charts of the site keep theirs.
