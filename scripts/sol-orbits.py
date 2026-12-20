"""Rebuild Explorer's compact JPL fits. See docs/sol-orbits.md. Requires NumPy."""
import argparse
import json
from pathlib import Path
import subprocess
from urllib.parse import urlencode

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
AU = 149597870.7
EPOCH = 2461406.5  # 2027-01-01 00:00 TDB
DEG = np.pi / 180

# Approximate sidereal periods only disambiguate whole revolutions between
# samples. The actual rates and phases are measured from the series.
MOONS = {
    'moon': (301, 27.322), 'phobos': (401, .31891), 'deimos': (402, 1.26244),
    'io': (501, 1.76914), 'europa': (502, 3.55118), 'ganymede': (503, 7.15455),
    'callisto': (504, 16.689), 'mimas': (601, .94242), 'enceladus': (602, 1.37022),
    'tethys': (603, 1.8878), 'dione': (604, 2.73692), 'rhea': (605, 4.5175),
    'titan': (606, 15.9454), 'iapetus': (608, 79.33), 'miranda': (705, 1.41348),
    'ariel': (701, 2.52038), 'umbriel': (702, 4.14418), 'titania': (703, 8.70587),
    'oberon': (704, 13.4632), 'proteus': (808, 1.12231), 'triton': (801, 5.87685),
    'charon': (901, 6.38722),
}
MINOR = {
    'ceres': '1;', 'haumea': '136108;', 'makemake': '136472;',
    'eris': '136199;', 'sedna': '90377;', 'halley': 'DES=1P; CAP;',
}


def elements(name, target, center, cache):
    path = cache / f'{name}.ELEMENTS'
    if not path.exists():
        params = dict(COMMAND=target, CENTER=f'500@{center}', EPHEM_TYPE='ELEMENTS',
                      REF_PLANE='ECLIPTIC', REF_SYSTEM='ICRF', CSV_FORMAT='YES',
                      OUT_UNITS='KM-D', OBJ_DATA='NO')
        if name in MOONS:
            params.update(START_TIME='JD2451545', STOP_TIME='JD2469808', STEP_SIZE='17d')
        else:
            params.update(TLIST=EPOCH)
        query = urlencode({k: f"'{v}'" for k, v in params.items()})
        url = 'https://ssd.jpl.nasa.gov/api/horizons.api?format=text&' + query
        response = subprocess.check_output(['curl', '--fail', '--retry', '2', '-sS', url], text=True)
        if '$$EOE' not in response:
            raise ValueError(f'{name}: {response[:500]}')
        path.write_text(response)
    response = path.read_text()
    if 'Ecliptic of J2000.0' not in response or 'KM-D' not in response or f'({center})' not in response:
        raise ValueError(f'Unexpected Horizons reference frame, units or center for {name}')
    lines = response.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines()
    # JD, a, e, i, node, periapsis, mean anomaly, true anomaly, mean motion
    return np.array([[float(line.split(',')[k]) for k in (0, 11, 2, 4, 5, 6, 9, 10, 8)]
                     for line in lines]).T


def local_angles(basis, inc, node, peri):
    """Rotate pole, periapsis and transverse vectors into Explorer's local basis."""
    i, n, w = np.array([inc, node, peri]) * DEG
    pole = np.array([np.sin(n)*np.sin(i), -np.cos(n)*np.sin(i), np.cos(i)])
    p = np.array([np.cos(n)*np.cos(w) - np.sin(n)*np.sin(w)*np.cos(i),
                  np.sin(n)*np.cos(w) + np.cos(n)*np.sin(w)*np.cos(i), np.sin(w)*np.sin(i)])
    q = np.cross(pole.T, p.T).T
    x, y, z = basis @ pole
    return (np.arccos(z) / DEG, np.arctan2(x, -y) / DEG,
            np.arctan2((basis @ p)[2], (basis @ q)[2]) / DEG)


def precession(t, vector):
    """Dominant rotating component of the inclination or eccentricity vector."""
    step = np.diff(t)
    if not np.all(step == 17):
        raise ValueError('The fit requires uniform 17-day samples')
    size = 16 * len(t)
    frequency = np.fft.fftfreq(size, step[0])[np.argmax(abs(np.fft.fft(vector, size)))]
    for k in range(6):
        candidates = frequency + np.arange(-5, 6) / (size * step[0] * 5**k)
        power = abs(np.exp(-2j * np.pi * candidates[:, None] * t) @ vector)
        frequency = candidates[np.argmax(power)]
    coefficient = np.mean(vector * np.exp(-2j * np.pi * frequency * t))
    return abs(coefficient), np.angle(coefficient, deg=True), frequency * 360


def longitude_fit(t, longitude, periods):
    columns = [np.ones_like(t), t]
    for period in periods:
        phase = 2 * np.pi * t / period
        columns.extend([np.cos(phase), np.sin(phase)])
    matrix = np.column_stack(columns)
    coeff = np.linalg.lstsq(matrix, longitude, rcond=None)[0]
    terms = [dict(amplitude=np.hypot(a, b), phase=np.arctan2(-b, a) / DEG, periodDays=period)
             for period, a, b in zip(periods, coeff[2::2], coeff[3::2])]
    return coeff[0], coeff[1], terms, matrix @ coeff


def fit_moon(name, samples, basis):
    jd, a, e, i, node, peri, mean, true, _ = samples
    t = jd - EPOCH
    i, node, peri = local_angles(basis, i, node, peri)
    sign = 1 if i.mean() < 90 else -1
    apsis = peri + sign * node
    longitude = apsis + mean
    inc, node0, dn = precession(t, (i if sign > 0 else 180-i) * np.exp(1j * DEG * node))
    # Remove the once-per-revolution component induced by the planet's
    # oblateness before fitting the secular eccentricity (important for Tethys).
    eccentricity = e * np.exp(1j * DEG * apsis)
    orbital = np.exp(1j * DEG * longitude)
    ecc, apsis0, dp = precession(t, eccentricity - np.mean(eccentricity / orbital) * orbital)

    guess = 360 / MOONS[name][1]
    periods = []
    if name == 'moon':
        # Fit the leading lunar inequalities (evection, variation, annual
        # equation) in anomaly, accounting for the fitted ellipse itself.
        nu = (apsis + true - apsis0 - dp*t) * DEG
        E = np.arctan2(np.sqrt(1 - ecc**2)*np.sin(nu), ecc + np.cos(nu))
        longitude = (E - ecc*np.sin(E)) / DEG + apsis0 + dp*t
        periods = [1 / (2/29.530589 - 1/27.55455), 29.530589/2, 365.2596]
    residual = np.unwrap((longitude - guess*t) * DEG) / DEG
    if name in ('mimas', 'tethys', 'miranda'):
        # Resolve one slow libration simultaneously with the longitude drift.
        grid = np.linspace(3500, 35000, 500)
        for _ in range(3):
            best = min(grid, key=lambda p: np.std(residual - longitude_fit(t, residual, [p])[3]))
            grid = best + np.linspace(-1, 1, 41) * (grid[1] - grid[0])
        periods = [best]
    lon0, drift, terms, fitted = longitude_fit(t, residual, periods)
    # Fit the actual radius, not the instantaneous two-body semimajor axis.
    radius = a * (1 - e**2) / (1 + e*np.cos(true * DEG))
    M = (fitted + guess*t - apsis0 - dp*t) * DEG
    E = M
    for _ in range(8):
        E = M + ecc*np.sin(E)
    axis = np.mean(radius / (1 - ecc*np.cos(E)))
    result = dict(a=axis/AU, e=ecc, i=inc if sign > 0 else 180-inc, node=node0 % 360,
                  peri=(apsis0 - sign*node0) % 360, m0=(lon0 - apsis0) % 360, n=guess + drift - dp,
                  rates=dict(node=36525*dn, peri=36525*(dp - sign*dn)))
    if terms:
        result['anomalyTerms'] = terms
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path, help='Directory for raw Horizons responses')
    cache = parser.parse_args().cache
    cache.mkdir(parents=True, exist_ok=True)
    # Use the actual layout bases so the node's zero direction and signs agree.
    js = """import { sol } from './src/data/sol.ts';
    import { SystemLayout } from './src/lib/astro/layout.ts';
    console.log(JSON.stringify(Object.fromEntries(new SystemLayout(sol).nodes.map(n => [n.body.id, n.basis]))));"""
    bases = json.loads(subprocess.check_output(
        ['node', '--import', 'tsx', '--input-type=module', '-e', js], cwd=ROOT))
    rows = {}
    for name, (target, _) in MOONS.items():
        data = elements(name, target, target // 100 * 100 + 99, cache)
        rows[name] = fit_moon(name, data, np.array(bases[name] or np.eye(3)))
    for name, target in MINOR.items():
        data = elements(name, target, 10, cache)
        _, a, e, i, node, peri, m0, _, n = data[:, data[0] == EPOCH].ravel()
        rows[name] = dict(a=a/AU, e=e, i=i, node=node, peri=peri, m0=m0, n=n)
    lines = [f'  "{name}": {json.dumps(row, allow_nan=False)}' for name, row in rows.items()]
    (ROOT / 'src/data/horizons.json').write_text('{\n' + ',\n'.join(lines) + '\n}\n')


if __name__ == '__main__':
    main()
