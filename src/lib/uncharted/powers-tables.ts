import { goodsNames } from './goods';
import { owners } from './owners';
import { homesOf, members, powerList, powers } from './powers';
import { houseList } from './rivals';
import { towns } from './towns';

// The rows of the tables in docs/POWERS.md, from the rules themselves. A test
// compares them, so a number that changes here cannot stay behind there.

const row = (cells: string[]) => '| ' + cells.join(' | ') + ' |';
export const sheetRows = () => powerList.map((p) => row([
  owners[p.id].name, [...homesOf(p.id).map((town) => towns[town].name), ...(p.desk ? ['a desk at ' + towns[p.desk].name] : [])].join(', '), p.livesOn,
  p.short.map((g) => goodsNames[g].toLowerCase()).join(', '), p.foe ? powers[p.foe].called.replace(/^the /, '') : '·', p.envoy.name,
]));
export const favourRows = () => powerList.map((p) => row([owners[p.id].name, p.trusted.say, p.partner.say]));
export const memberRowsOf = () => members.map((m) => row([owners[m.of].name, m.name, m.wants.map((g) => goodsNames[g].toLowerCase()).join(', ')]));
export const houseRows = () => houseList.map((h) => row([h.name, h.head.name, h.lanes.map((l) => towns[l.a].name + ' to ' + towns[l.b].name).join(', '), String(h.nerve.most)]));
