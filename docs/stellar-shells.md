# Stellar neighbourhood layers

Choose **Nearby stars → Layers**. The map has independent switches for names, light-year rings, height lines, Oort clouds and astrospheres. From another system you can also show the line to Sol. Select a star to highlight its shells and see approximate physical radii in AU and light-years. The map keeps its settings during visits. Returning to the planets restores the system controls.

Blue marks the outer cloud edge. Amber marks the wind bubble. A dashed boundary uses Sol as a size reference wherever a system lacks a usable estimate. Each catalogue entry gets one centre, including unresolved multiples. Small and distant shells fade with zoom to keep the nearest systems readable. Picking a system brings its resolved shells forward.

Inside another system, use **Layers → Astrosphere** or **Oort cloud** to frame a boundary. The **Astrosphere and Oort cloud** switch controls the local view, including the cloud’s inner edge. If the cloud reaches halfway to the nearest star, its preset frames both systems on the neighbourhood map. Sol keeps its existing **Belts and clouds** layer.

## What the sizes mean

The map uses linear distances between stars even when the planetary view is logarithmic. Wind radii default to **×200** on the map because 120 AU spans only 0.0019 light-years. Choose **True size** to remove that enlargement. The map can then omit subpixel shells. Cloud radii always follow the map scale. The simulation uses none of these shells for gravity, collisions or navigation.

### Comet clouds

The [estimated extent of Sol’s Oort cloud](https://www.nationalacademies.org/read/26522/chapter/7) motivates the existing display range of 2,000–100,000 AU. We scale both edges by the cube root of the stellar mass in solar units, following the [tidal-radius approximation in equation 1](https://academic.oup.com/mnras/article/473/4/5432/4562621) under similar Galactic conditions. A star of 0.125 solar masses would have an illustrative range of 1,000–50,000 AU. Planetary scattering, stellar encounters and the local environment could give very different boundaries. This model cannot establish whether a cloud exists.

Single stars use catalogue masses where available. For CNS5 stars with usable photometry, the map interpolates a coarse [Pecaut and Mamajek dwarf sequence](https://www.pas.rochester.edu/~emamajek/EEM_dwarf_UBVIJHK_colors_Teff.txt) by absolute Gaia G magnitude. The displayed mass is marked as derived. A temperature discrepancy above 15% excludes likely outliers. Missing data, placeholder values, out-of-range stars and unresolved multiples use the dashed reference. The small bundled map carries the same mass and provenance columns as the catalogue response.

### Wind bubbles

Sol’s heliopause uses the existing 120 AU approximation. For other stars we represent the astrosphere with a spherical model of the wind boundary. Wind speed, mass loss and external pressure all matter. Different models can yield very different values.

| System | Radius drawn in AU | Source and assumptions |
| --- | ---: | --- |
| Proxima Centauri | 75 | [Mesquita et al., table 1](https://academic.oup.com/mnras/article/515/1/1218/6608871) |
| AU Mic | 980 | [Table 1](https://academic.oup.com/mnras/article/515/1/1218/6608871), low mass loss. The high scenario gives 6,140 AU. |
| GJ 15 A, GJ 273, GJ 338 B, GJ 411, GJ 887 | 240, 12, 52, 6, 18 | [Mesquita et al., table 3](https://arxiv.org/pdf/2110.13712#page=5), in the listed order |
| GJ 436 | 33 | [Mesquita et al., table 2](https://arxiv.org/pdf/2105.09251#page=5), preferred case A. Case B gives 363 AU. |

These are static estimates. Only Sol’s [current sheet](solar-history.md) replays the historical wind and magnetic tilt.
