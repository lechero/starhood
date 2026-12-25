import type { NewSpeciesHull } from '../../../engine/new-species-fleet';
import type { ShipText, SpeciesId } from '../text';

// The ships of the United Systems. There is one navy for all four peoples, so
// where the story does not say who serves aboard, a large ship has all four.
const everyone: SpeciesId[] = ['human', 'gont', 'alumari', 'knuknu'];

export const unitedSystemsShips: Partial<Record<NewSpeciesHull, ShipText>> = {
  'tns-valor': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Valor is the ship that goes out from Thanatos to meet RSV Lowelana. In her first battle she jumps between two destroyers and their missiles, and cripples both with one salvo. In the next she destroys five more, and then the warp disruptor that they were guarding. By the end her shield is almost gone.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. Two long cannons lie in open trenches on either side of a blunt bow. Over the rest of her, plates overlap like bark. Smaller guns stand on the deck and the keel, and a door in each side leads to the shuttle bay.',
        ],
      },
    ],
    crew: ['human'],
    facts: [
      {
        label: 'Enemy ships destroyed',
        value: 'Two in her first battle, six in her second',
        tier: 'stated',
        at: 'ch 3, 20:50; ch 7, 1:11:41',
      },
      { label: 'Cargo bays', value: 'Two, in the nose', tier: 'stated', at: 'ch 7, 1:09:26' },
    ],
    links: [
      { to: 'tns-drop-shuttle', as: 'carries' },
      { to: 'tns-armstrong', as: 'sister of' },
      { to: 'tns-omni-disruptor', as: 'see also' },
    ],
    aliases: ['Valour warship gunship escort Wong Tim'],
  },
  'tns-armstrong': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Armstrong works alone, far ahead of the fleet. She stops in the dark between the stars, scans a system, and moves on. In two days she searches 18 of them. Then she finds the stronghold of the Omni Union. Later she fights at Sol against 578 ships.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. The story calls her both a scout and a frigate, so she has Valor’s hull in darker paint. A pair of large sensors stands on her back, and cooling fins cover her shoulders. Two of Valor’s smaller guns are gone. The story gives her no landing craft, so her shuttle bay stands empty. Who is aboard is our own choice.',
        ],
      },
      {
        title: 'Later in the story',
        text: [
          'In that battle a stray slug breaks her shield and ruins her port engine. A second one goes through the chamber of her FTL drive. Captain Neil sends everyone who is not needed to the escape pods. Then Armstrong flies in among the disruptors and overloads the drive. The blast destroys her, the disruptors and most of the ships around them. She is the only ship that the navy loses that day.',
        ],
        book: 1,
      },
    ],
    crew: ['human'],
    facts: [
      { label: 'Systems searched in two days', value: 18, tier: 'stated', at: 'ch 16, 2:30:15' },
      { label: 'Enemy ships destroyed at Sol', value: 12, tier: 'stated', at: 'ch 22, 4:13:22' },
    ],
    aliases: ['spy recon reconnaissance Neil'],
  },
  'tns-liberty': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Liberty belongs to Second Fleet and serves under Captain Young. Her Marines fight Gont rebels on the farming world of Tanar. Later she is one of six destroyers that test a way through the enemy’s jamming. She comes out under the stern of a battleship, follows every turn, and wins with two slugs.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. Her bow is split, and two cannons lie back to back between its long cheeks, so both hit one point. A landing deck cuts through her from side to side, with a shuttle on either side of it. She has screens in place of windows, so she shows few lamps. Her tally is painted beside the bridge.',
        ],
      },
    ],
    crew: everyone,
    aboard: { tier: 'worked', at: 'ch 31, 6:40:58; ch 31, 6:46:14' },
    facts: [
      {
        label: 'Enemy ships destroyed',
        value: '223 corvettes, 118 frigates, 52 destroyers, 7 cruisers and a battleship',
        tier: 'stated',
        at: 'ch 34, 7:21:59; ch 34, 7:31:30',
      },
    ],
    links: [
      { to: 'tns-drop-shuttle', as: 'carries' },
      { to: 'tns-omni-battleship', as: 'see also' },
      { to: 'tns-republic-destroyer', as: 'see also' },
    ],
    aliases: ['warship Marines Young Orion'],
  },
  'tns-thanatos': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Her papers call Thanatos a diplomatic ship. She takes in RSV Lowelana, mends her, and brings her to Urona 3 for the first talks between two powers. No envoy of the United Systems has gone unarmed since the Dorin war. That is why she has four great cannons and carries warships. The AI Omega helped to design her and suggested the name, after the Greek figure of death.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours, drawn from a few hints. Thick plates cover nearly all of her, and from afar she looks like driftwood. Our plates follow a grain, and she swells under each of the four cannons. Five docks for frigates lie on each side, and three of the ten stand open. Behind glass run her roads, with buses on them.',
        ],
      },
    ],
    crew: everyone,
    facts: [
      { label: 'Frigates aboard', value: 10, tier: 'stated', at: 'ch 8, 1:15:45' },
      { label: 'Fighters aboard', value: 100, tier: 'stated', at: 'ch 8, 1:15:45' },
      {
        label: 'Omni Union ships needed to beat her',
        value: 315,
        tier: 'stated',
        at: 'ch 29, 6:06:29',
      },
    ],
    links: [
      { to: 'tns-valor', as: 'carries' },
      { to: 'tns-et-21', as: 'carries' },
      { to: 'tns-envoy-shuttle', as: 'carries' },
      { to: 'tns-bus', as: 'carries' },
      { to: 'tns-leviathan', as: 'see also' },
      { to: 'tns-hss-aurora', as: 'see also' },
    ],
    aliases: ['embassy ambassador mothership warship Wong'],
  },
  'tns-leviathan': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Leviathan is what Thanatos would be if she were built for war, and she is much larger. She and her sister Kali are called home to guard Sol. The class is getting old by now. There is talk of a new one with room for 50 destroyers.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. She swells amidships like the asteroid from which the first carrier was made. In that swell lie her docks, three rows of five on each side, and her fighter bays glow as long slits between the plates. The numbers of ships, great cannons and chain guns come from the story. It does not say who serves aboard. The navy takes all four peoples, so we count all four.',
        ],
      },
    ],
    crew: everyone,
    facts: [
      { label: 'Destroyers aboard', value: 30, tier: 'stated', at: 'ch 12, 1:56:21' },
      { label: 'Fighters aboard', value: 500, tier: 'stated', at: 'ch 12, 1:56:21' },
      { label: 'Chain guns', value: 90, tier: 'stated', at: 'ch 12, 1:56:28' },
    ],
    links: [
      { to: 'tns-liberty', as: 'carries' },
      { to: 'tns-et-21', as: 'carries' },
    ],
    aliases: ['supercarrier warship Ki Kaye Coli Colie'],
  },
  'tns-tripoli': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Tripoli stands off and fires from far away, and one slug of hers can pass through several ships. With Agincourt and Arumara she guards Sol against 578 ships. She is the main target there, and she loses all her shields. Everybody who serves on a battleship draws danger pay. Arumara is a Knuknu ship.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours, from one hint: a squared rod with smaller rods all over it. A raised collar stands every 400 m. Between the collars each of the four faces repeats one grid of guns, so she has no weak side. One more cannon runs along her whole length and opens in the bow. The story does not mention that one. It does not say who serves aboard either, so we count all four peoples.',
        ],
      },
    ],
    crew: everyone,
    facts: [{ label: 'Anti-ship weapons', value: 250, tier: 'stated', at: 'ch 12, 1:56:53' }],
    links: [{ to: 'tns-lacedaemon', as: 'see also' }],
    aliases: ['warship capital ship Aen Court Ain Court Aruma'],
  },
  'tns-lacedaemon': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Lacedaemon commands five million ships. We take them for Second Fleet, under Admiral Archibald. Her work is to lead and not to fight, but her guns come close to those of a battleship. Her bridge is also the command center of the fleet, and it is never quiet.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. Inside is the squared bar of a battleship. Around it hang four walls of armor, clamped at the corners, with a gap behind them. Most of the great gun seats are plated over. The long, low house of the fleet command lies on top, among masts and sensors, and a dock in one side takes a visiting frigate. The story does not say who serves aboard, so we count all four peoples.',
        ],
      },
    ],
    crew: everyone,
    facts: [
      { label: 'Ships under her command', value: 5000000, unit: 'ships', tier: 'stated', at: 'ch 33, 7:10:56' },
    ],
    aliases: ['battleship command ship headquarters Archibald Second Fleet'],
  },
  'tns-nidhogg': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Nidhogg spends nearly all her time waiting. An admiral always commands her. Nobody may volunteer to serve aboard, and those who are chosen are checked closely. She is named after the dragon that gnaws at the roots of the world tree.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. Three square shells of armor lie one inside the other, and the gaps in each show the next. A square well takes up the whole bow and goes down in eight steps. She has no windows, and her bridge looks out through a row of cameras. Her only dock is on the port side, with one frigate in it. The story does not say which peoples serve aboard, so we count all four.',
        ],
      },
      {
        title: 'Later in the story',
        text: [
          'Her main weapon is a beam that makes a star explode, and she survives the blast. Everybody is meant to half know this, so that nobody dares to start a war of extermination. Until the attack on the stronghold, the beam had only been fired in tests. There it destroys the star, and with it five planets, every enemy ship and Prime 29. She is officially the only one of her kind. Others lie hidden in deep space without crews.',
        ],
        book: 1,
      },
    ],
    crew: everyone,
    facts: [
      { label: 'Commander', value: 'Always an admiral', tier: 'stated', at: 'ch 40, 8:58:38' },
      { label: 'Age', value: 'Built after the Dorin war', tier: 'stated', at: 'ch 36, 8:06:58' },
      {
        label: 'Main weapon',
        value: 'A beam that makes a star explode',
        tier: 'stated',
        at: 'ch 35, 7:34:09',
        book: 1,
      },
    ],
    aliases: ['Nidhog warship dragon'],
  },
  'tns-et-21': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The ET-21 is the best fighter of the United Systems. Fighters have a short reach and do little harm to a warship, so in peace they mostly police ships that ignore the docking rules. In war they hunt guns on the ground for the Marines. It can fly with nobody aboard, and then its pilot feels none of the turns.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. It is one smooth body, from a needle nose to a broad back that covers both engines. Short swept wings grow out of its shoulders, with two missile racks under each. The guns sit where the wings begin. We gave it a canopy and a seat for a human, for the times when somebody does ride along.',
        ],
      },
    ],
    crew: ['human'],
    aboard: { tier: 'worked', at: 'ch 38, 8:28:59' },
    facts: [
      {
        label: 'Weapons',
        value: 'Two of 50 mm, each at 5,000 rounds a minute',
        tier: 'stated',
        at: 'ch 21, 4:01:45; ch 38, 8:29:15',
      },
      { label: 'Places for missiles', value: 4, tier: 'stated', at: 'ch 21, 4:01:45' },
    ],
    aliases: ['ET21 ET 21 interceptor drone aircraft jet Hellfire'],
  },
  'tns-drop-shuttle': {
    sections: [
      {
        title: 'In the story',
        text: [
          'This shuttle puts a squad of Marines on the ground and fetches it again. They step out through a shield that stands in the hatch. Fire that is not meant for aircraft does not trouble it. When something does hit, the cabin lights turn red, and an alarm sounds that nobody can switch off.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. It is an armored box between four engine pods, on two long skids. Inside, a bench along the walls seats twelve, and the leader sits on the bulkhead. A ramp drops at the stern, and the frame around the hatch throws the shield. One gun hangs under the chin.',
        ],
      },
    ],
    crew: everyone,
    aboard: { tier: 'stated', at: 'ch 30, 6:28:51' },
    facts: [{ label: 'Weapons', value: 'Turrets that fold out', tier: 'stated', at: 'ch 30, 6:28:10' }],
    links: [{ to: 'tns-envoy-shuttle', as: 'see also' }],
    aliases: ['dropship landing craft lander transport Marines'],
  },
  'tns-envoy-shuttle': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Guests of the United Systems travel in comfort. The shuttle has soft seats, tables and a fridge full of human food, and its large windows show almost everything outside. One of them brings Kon, a guest from the Republic, over to Thanatos.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. It has the frame of the drop shuttle, with the same four engine pods and two skids, under a smooth skin without armor. Six wide panes run along each side, and a curved door stands where a seventh would be. It has no gun. Who is aboard is our own choice.',
        ],
      },
    ],
    crew: ['human'],
    aliases: ['envoy ambassador passenger guest Kon'],
  },
  'tns-bus': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Thanatos is so large that she has roads, and buses run on them. One ride goes from the guest quarters to the repair bay, and another from there toward the bridge. Those two rides are the best measure of Thanatos that the story gives, and we worked out her length from them.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. It is a floor on four wheels with a roof, two benches back to back, and no walls. There are no seats in the front, so that a Gont can stand there on four legs.',
        ],
      },
    ],
    crew: everyone,
    facts: [
      { label: 'Guest quarters to repair bay', value: 8, unit: 'minutes', tier: 'stated', at: 'ch 9, 1:21:12' },
      { label: 'Repair bay to bridge passage', value: 10, unit: 'minutes', tier: 'stated', at: 'ch 9, 1:26:15' },
    ],
    aliases: ['tram car vehicle road'],
  },
  'tns-disruptor-buoy': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The Omni Union has machines that keep ships from jumping. The United Systems learned how they work and built its own. With these buoys in place, attackers have to leave warp outside the system and come in on slow engines.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. Three rings lie one inside the other, and they fold flat so that a missile bay can drop them. In the middle sits a cheap copy of an FTL drive. It holds a tunnel open that no ship can use.',
        ],
      },
      {
        title: 'Later in the story',
        text: [
          'Jammers of this kind hold Prime 29 where it is. The fleets leave them running when they pull out of the system, and so it cannot escape.',
        ],
        book: 1,
      },
    ],
    aboard: { tier: 'worked', at: 'ch 33, 7:07:51' },
    links: [{ to: 'tns-omni-disruptor', as: 'see also' }],
    aliases: ['warp jammer jamming mine'],
  },
  'tns-mac-platform': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The United Systems orders these guns for its planets and moons. Many stations make the parts, and the platforms are put together at Sol. The work stays on time, though that gets harder while the fleets gather for the attack.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. It is a gun with a station bolted around it, made of six kinds of module. Each one fits into the hold of a freighter and wears its kind and its number. Eight power blocks and eight radiators serve the barrel, and four arms carry the thrusters. A watch of six works in one small pod.',
        ],
      },
    ],
    facts: [
      { label: 'First ones ready to assemble in', value: 3, unit: 'days', tier: 'stated', at: 'ch 20, 3:39:44' },
    ],
    aliases: ['orbital cannon gun station battery defense'],
  },
};
