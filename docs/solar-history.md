# Solar history in the Sol explorer

In **Layers → Heliospheric current sheet**, choose **Solar history**. The slider and the two comparison buttons set the whole simulation date and pause playback. Resume in either direction with the time bar. **Manual** keeps the chosen tilt and starts the wind at 400 km/s.

## Follow the wind to the heliopause

Choose **Layers → Heliopause** to turn on the sheet and frame its outer edge. **Linear** shows the change in fold spacing most clearly. **Logarithmic** keeps the inner planets visible. The pink folds turn violet and then blue through the heliosheath. The cyan rim marks the 120 AU reference surface.

[NASA reports the Voyager termination shock crossings](https://science.nasa.gov/mission/voyager/interstellar-mission/) at 94 and 84 AU. We use a spherical shock at 90 AU. Beyond it we model the radial wind at 40% of its upstream speed, an illustrative simplification of the [slowing and compression in the heliosheath](https://science.nasa.gov/learn/heat/resource/components-of-the-heliosphere/). The real flow can turn, and the boundaries move. The wind time on the map is an estimate based on that model. When the archive runs out partway through the calculation, the folds stop there and the viewer reports incomplete history.

## Compare with light

**Layers → Light travel time** changes the ruler, distance rings and readouts in both the system and neighbourhood views. Light crosses 120 AU in about 16.6 hours, compared with about 714 days for the manual wind model. The ruler uses the [SI vacuum speed of light](https://www.nist.gov/pml/special-publication-330/sp-330-section-2) and the true separation at the simulation date. The object list shows one-way times from the star to each planet and from a planet to its moons. Enlarging bodies or displaying a logarithmic map leaves those times unchanged.

## Comparing solar activity

The two dates sample [NASA's comparison of solar minimum and maximum](https://science.nasa.gov/svs/nasa-noaa-announce-that-the-sun-has-reached-the-solar-maximum-period/). They illustrate those periods. Neither date identifies the exact instant of an extremum.

| Simulation date at noon UTC | Estimated tilt | Wind proxy |
| --- | ---: | ---: |
| 15 December 2019 | 13.9° | 375 km/s |
| 15 May 2024 | 69.2° | 410 km/s |

## What the data mean

- The [Wilcox Solar Observatory table](http://wso.stanford.edu/Tilts.html) gives estimates of the sheet's latitude from photospheric magnetic observations. We use the classic potential-field model's mean northern and southern extent (`L_av`), at the midpoint between successive Carrington rotation starts. The last row may be incomplete, so we omit it. The model grid has limited polar coverage. Above 70° we draw 70° and display a lower bound. Reference — J. T. Hoeksema, *Space Science Reviews* 72, 137–148 (1995).
- [NASA SPDF's OMNI 27-day file](https://spdf.gsfc.nasa.gov/pub/data/omni/low_res_omni/omni_27_av.dat) contains multi-spacecraft, near-Earth wind speeds. [OMNI documentation, sections 3 and 4](https://omniweb.gsfc.nasa.gov/html/ow_data.html) specifies the start of each Bartels rotation, contributing days and field 25 in km/s. We use the centre of each 27-day interval, subtract an estimated travel time from the Sun to Earth, and discard empty intervals and the 9999 fill value. Partial intervals with contributing days remain.
- The two rotation calendars differ. We interpolate each series independently in Julian days, with no extrapolation or interpolation across gaps longer than 35 days. The snapshot covers 10 June 1976 to 26 August 2025, with a wind gap from mid-October 1982 to late February 1983. Unsupported dates visibly fall back to Manual.

The rendering approximates the [tilted Parker model](https://angeo.copernicus.org/articles/37/299/2019/). Each radial step adds its travel time using the wind speed at the previous step's estimated launch date. The accumulated age sets the spiral lag and selects an earlier tilt. The outer sheet stops at a data gap. At fast playback the viewer caps the Sun's apparent rotation to prevent strobing.

The bright spirals trace the northern and southern latitude extrema of a single wavy sheet. At each radius those extrema are half a turn apart. Their contrast fades as the tilt approaches zero. [NASA Wind’s illustrations](https://wind.nasa.gov/mfi/hcs/hcs_shape.html) show why this two-sector approximation can miss more complex patterns, including four sectors in a rotation.

The sheet's absolute longitude and detailed geometry are illustrative. A near-Earth wind speed acts as a proxy in all directions. The model omits transient events, stream interactions and complex magnetic topology. It cannot predict crossings or provide live space weather.

## Refreshing the offline snapshot

Save the two linked archive files locally and review the source formats before regenerating. Stanford served its table over HTTP when checked, so verify the source independently before adopting an update. The importer accepts numeric rows and does not execute the downloaded content.

```sh
node --import tsx scripts/solar-history.ts /path/to/Tilts.html /path/to/omni_27_av.dat
pnpm exec vitest run src/lib/astro/solar-history.test.ts src/engine/current-sheet.test.ts
```

The viewer loads the generated numeric pairs in `src/data/solar-history.json` offline. This snapshot contains 660 WSO estimates and 663 OMNI intervals. The WSO page reported its last update on 23 October 2025. The input SHA-256 digests identify the files used for this snapshot.

| File | SHA-256 |
| --- | --- |
| Tilts.html | `55ee840b96c63244bc6a8764813fa6653d1410d12016dedce3fdc7a2f1526cd7` |
| omni_27_av.dat | `7e01df38a4ecfec232ee4dfcf1314ef405867cb29db826e2505acaacf15c84cb` |
