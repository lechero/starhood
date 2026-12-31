import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hires, officers, stationNames } from './crew';
import { faces, pipPortrait } from './faces';
import { keepers } from './towns';

const onDisk = (file: string) => join(process.cwd(), 'public', file);

describe('the portraits', () => {
  const ashore = Object.values(keepers),
    aboard = [...officers, ...hires];

  it('keeps the advisor portrait within the same 60 kB budget as the crew', () => {
    expect(statSync(onDisk(pipPortrait)).size).toBeLessThan(60_000);
  });

  it('have a row for every keeper, clerk, officer and hire, and for nobody else', () => {
    const wanted = [...ashore.map((k) => k.id), ...aboard.map((p) => p.id)].sort();
    expect(Object.keys(faces).sort()).toEqual(wanted);
  });

  it('have their pictures on disk, each under 60 kB', () => {
    for (const [id, face] of Object.entries(faces))
      for (const file of [face.file, face.round, face.card ?? face.file]) {
        expect(file.startsWith('/uncharted/people/' + id), file).toBe(true);
        expect(existsSync(onDisk(file)), file).toBe(true);
        expect(statSync(onDisk(file)).size, file).toBeLessThan(60_000);
      }
  });

  it('name the person and the role in the alt text', () => {
    const named = (id: string, name: string, role: string) => {
      const alt = faces[id].alt.toLowerCase();
      expect(alt, id).toContain(name.toLowerCase());
      expect(alt, id).toContain(role.toLowerCase());
    };
    for (const k of ashore) named(k.id, k.name, k.role);
    for (const p of aboard) named(p.id, p.name, stationNames[p.station]);
  });

  it('have a brief of one line for each', () => {
    for (const [id, face] of Object.entries(faces)) {
      expect(face.brief.length, id).toBeGreaterThan(40);
      expect(face.brief, id).not.toContain('\n');
      expect(face.alt.endsWith(face.brief), id).toBe(true);
    }
  });
});
