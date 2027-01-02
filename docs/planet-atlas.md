# Starhood planetary atlas

In `/ship`, choose **Local → Surface** and select a body. Drag to rotate and pinch or scroll to zoom. **Stations** restores the station ring. The inspection camera follows the chosen body while the simulation keeps its position, velocity and clock. The Sun lights the surface from its simulated direction. The initial viewpoint faces the day side at an angle to the terminator.

## Sources and rebuild

Keep [the map credits](../public/worlds/credits.txt) with the assets. The checked-in files work offline. To rebuild the new assets, install the WebP command-line tools with TIFF support and run `node scripts/planet-assets.mjs /path/to/inputs` from the repository root.

- From [Solar System Scope](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), use `8k_mercury.jpg`, `4k_venus_atmosphere.jpg`, `8k_mars.jpg`, `8k_jupiter.jpg`, `8k_saturn.jpg`, `2k_saturn_ring_alpha.png`, `2k_uranus.jpg`, `2k_neptune.jpg` and `2k_sun.jpg`. The Sun and cloud decks are illustrative. Venus shows its atmosphere.
- Get the [MOLA 16 pixels per degree topography grid](https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg016/megt90n000eb.img) as `megt90n000eb.img` and see its [PDS label](https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg016/megt90n000eb.lbl). This is signed, big-endian height in metres. Shift the 0° meridian half a map to align with the color texture. Encode east and north gradients in red and green, with 128 at zero and 240 units per unit slope. Read slopes as linear data and apply 1.65× relief in the lighting pass.
- Download the [Ceres Dawn mosaic](https://planetarymaps.usgs.gov/mosaic/Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif) as `ceres.tif` and the [Vesta Dawn HAMO mosaic](https://planetarymaps.usgs.gov/mosaic/Vesta_Dawn_FC_HAMO_Mosaic_Global_74ppd.tif) as `vesta.tif`. Both retain lighting in the source images. Vesta has gaps in coverage near the poles.
- Callisto, Titan, Titania, Triton, Pluto and Charon are drawn by `node --import tsx scripts/far-world-maps.ts`, from no photograph. Valhalla, Messina Chasma, the cap of Triton and the heart of Pluto lie where they really lie. The small craters and the grain are made up. Only [Uncharted](UNCHARTED.md#the-five-far-ports) shows these worlds.
- Pallas and Psyche use seeded crater fields. All four minor bodies use approximate triaxial geometry for rendering only. Scale references include [NASA’s Vesta sheet](https://science.nasa.gov/wp-content/uploads/2023/09/dawn-vesta.pdf) and [NASA’s description of Psyche](https://science.nasa.gov/solar-system/asteroids/16-psyche/). Navigation uses the existing mean radii, masses and orbital elements in the Sol and Living Sol catalogs.

## Mining

Choose **In Reach → Mining** or zoom out in **Inner Solar** and select a reachable belt port. Execute the course and open **Mine** after docking. Starting the station rig resumes the flight clock at the selected rate. At 1 h/s, a Vesta rig fills its 250 kg bin in 2.5 seconds.

Each site has one finite deposit and a separate station bin. The station buys whole kilograms, leaving fractional ore in storage. Bins and proceeds are local to the flight. The station keeps the ore, so no mass is added to Aurora. Idle time counts only while the simulation clock runs. Full bins stop automatically. Clearing a bin after an automatic stop requires restarting the rig to resume extraction. Previewing a course leaves the live clock frozen. **Reset flight** clears all four sites and proceeds. The Living Sol career and trading accounts are independent.
