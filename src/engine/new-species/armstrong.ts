import { frigate } from './valor';

// USSS Armstrong: Valor's hull in the scout role, in darker paint.
const night = { plate: 0x47535f, pale: 0x6b7783, weathered: 0x57524b, deep: 0x2d3641 };

export const geometry = (through = false) => frigate({ number: '31', livery: night, scout: true, through });
