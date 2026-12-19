/** Kilometres in one astronomical unit (IAU 2012, exact). */
export const AU_KM = 149_597_870.7;
/** Distance light travels in vacuum in one SI second, in AU. */
export const LIGHT_SECOND_AU = 299_792.458 / AU_KM;
/** Astronomical units in one light-year. */
export const LY_AU = 63_241.077;
/** Astronomical units in one parsec. */
export const PC_AU = 206_264.806;
/** Light-years in one parsec. */
export const PC_LY = 3.261_563_8;

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;

/** Julian date of the J2000.0 epoch (2000-01-01 12:00 TT). */
export const J2000 = 2_451_545.0;
export const DAYS_PER_CENTURY = 36_525;
export const DAYS_PER_YEAR = 365.25;
export const SECONDS_PER_DAY = 86_400;

/** Mean obliquity of the ecliptic at J2000, degrees. */
export const OBLIQUITY_DEG = 23.439_291_1;

/** Mean motion of a massless body at 1 AU from a 1 solar-mass star, degrees per day. */
export const GAUSS_DEG_PER_DAY = 0.985_607_668_6;

export const SUN_RADIUS_KM = 695_700;
export const SUN_MASS_KG = 1.988_47e30;
/** Representative radial speed for the idealised current sheet. */
export const SOLAR_WIND_KM_S = 400;
/** Nominal equatorial radii, as used by exoplanet catalogues. */
export const EARTH_RADIUS_KM = 6_378.1;
export const EARTH_MASS_KG = 5.972_37e24;
export const JUPITER_RADIUS_KM = 71_492;
