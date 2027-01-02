import { VesselCommand } from './VesselCommand';
import { BattleBridge } from './BattleBridge';
import { AdmiralOrders } from './AdmiralOrders';
import { BattleScope, FighterOrders } from './BattleCommand';
import { CacView } from '~/components/cac/CacView';
import { BattleMap } from './BattleMap';
import { SpaceOperations } from './SpaceOperations';
import { StationInspector } from './StationInspector';
import { TradeExchange } from './TradeExchange';
import { FlightOperations, WeaponsDrill, ShieldDrill } from './FlightOperations';
import { SystemsConsole } from './SystemsConsole';
import { InteriorExplorer } from './InteriorExplorer';
import { OutpostExplorer } from './OutpostExplorer';
import { ContractBoard } from './ContractBoard';
import { AdmiralLocal } from './AdmiralLocal';
import { ThreatBoard } from './ThreatBoard';
import { OperationsBoard } from './OperationsBoard';
import { DamageControl } from './DamageControl';

// The boards of a fleet: Aurora's bridge, her battles, contracts and stations.
// Admiral's page brings them along. The page of another ship gets them when
// the captain opens one (later-desks.ts), because they are a quarter of the
// deck and she starts without them. Their styles are imported by ShipDeck.tsx,
// whose order of style sheets decides which rule wins.
export const desks = {
  VesselCommand,
  BattleBridge,
  AdmiralOrders,
  BattleScope,
  FighterOrders,
  CacView,
  BattleMap,
  SpaceOperations,
  StationInspector,
  TradeExchange,
  FlightOperations,
  WeaponsDrill,
  ShieldDrill,
  SystemsConsole,
  InteriorExplorer,
  OutpostExplorer,
  ContractBoard,
  AdmiralLocal,
  ThreatBoard,
  OperationsBoard,
  DamageControl,
};
export type Desks = typeof desks;
