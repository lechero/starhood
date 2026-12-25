import type { Material } from '../flight/ship-industry';
import type { FormationId } from './formations';

// The work the task force can take on at Ceres, and what can happen to it on
// the way there. Words and balance. The rules are in operations.ts.

export const skills = ['guns', 'eyes', 'care'] as const;
export type Skill = (typeof skills)[number];
export const skillNames: Record<Skill, string> = { guns: 'Guns', eyes: 'Eyes', care: 'Care' };

/** What an outcome gives or takes. A figure below zero is a loss. */
export interface Stakes {
  credits?: number;
  // Ore sent aboard: the claim's own, or metal from a wreck.
  kg?: number;
  // Condition of the claim, and the standing of its works.
  condition?: number;
  works?: number;
  // How far down the next raiders come in, in percent.
  scouted?: number;
  // Hours put on, or taken off, the time to the next raid.
  delay?: number;
  // Search zones ruled out.
  zones?: number;
}
export interface Choice {
  word: string;
  note: string;
  gain: Stakes;
  // Taken when it goes wrong, with the harm to each ship in percent.
  loss?: Stakes;
  hurt: number;
  won: string;
  lost: string;
}

export const postingKinds = ['burst', 'convoy', 'sweep', 'hulk', 'toll', 'trail'] as const;
export type PostingKind = (typeof postingKinds)[number];
export interface Posting {
  name: string;
  skill: Skill;
  // The rating two ships of the right sort would bring between them.
  need: number;
  hours: number;
  // `@` stands for the claim.
  brief: string;
  material?: Material;
  // Halfway through, her captain signals. The bold answer pays more and the
  // steady one is likelier to come off.
  signal: string;
  bold: Choice;
  steady: Choice;
}
export const postings: Record<PostingKind, Posting> = {
  burst: {
    name: 'Burst main',
    skill: 'care',
    need: 3,
    hours: 16,
    brief: 'A pressure main has burst under @. The company has nobody who can mend it.',
    signal: 'The main is going again, and nine people are still below it.',
    bold: {
      word: 'Send the crew down',
      note: 'Get them out and mend it for good.',
      gain: { works: 1, condition: 15, credits: 60 },
      loss: { condition: -10 },
      hurt: 10,
      won: 'Everyone is out and the main is better than new.',
      lost: 'The gallery came down. Everyone is out, but the main is gone.',
    },
    steady: {
      word: 'Seal the gallery first',
      note: 'Slower and safer. The main is patched, no more.',
      gain: { condition: 15, credits: 60 },
      loss: { condition: -5 },
      hurt: 0,
      won: 'The gallery held and the main is patched.',
      lost: 'The seal would not hold. They will have to dig a new gallery.',
    },
  },
  convoy: {
    name: 'Ore convoy',
    skill: 'guns',
    need: 3,
    hours: 14,
    brief: 'Ore barges are leaving @ for the transfer station. They want guns alongside.',
    signal: 'Two drive plumes are closing on the barges, and they do not answer.',
    bold: {
      word: 'Stand and fight',
      note: 'Every barge comes in, or we are hurt trying.',
      gain: { credits: 260, kg: 120 },
      loss: { condition: -8 },
      hurt: 25,
      won: 'They broke off burning. Every barge is in.',
      lost: 'They got among the barges before we could turn.',
    },
    steady: {
      word: 'Cut a barge loose',
      note: 'Leave them one and run the rest in.',
      gain: { credits: 140, kg: 40 },
      loss: { condition: -4 },
      hurt: 10,
      won: 'They stopped for the loose barge. The rest are in.',
      lost: 'They took the bait and came on regardless.',
    },
  },
  sweep: {
    name: 'Sweep the approaches',
    skill: 'eyes',
    need: 3,
    hours: 12,
    brief: 'Something beyond @ tells the raiders when to come. Go out and find it.',
    signal: 'We have a buoy, cold and still listening. Opening it may wake it.',
    bold: {
      word: 'Open it up',
      note: 'It knows their tracks. Lay the pickets across them.',
      gain: { credits: 80, scouted: 25 },
      loss: { delay: -6 },
      hurt: 15,
      won: 'We have their tracks. The next ones will come in hurt.',
      lost: 'It called out before it died. They know we are looking.',
    },
    steady: {
      word: 'Burn it where it lies',
      note: 'They lose their eyes here for a while.',
      gain: { credits: 60, delay: 12 },
      hurt: 0,
      won: 'The buoy is slag. They will have to come and look for themselves.',
      lost: 'It drifted off dark before we had the range.',
    },
  },
  hulk: {
    name: 'Drifting hull',
    skill: 'care',
    need: 4,
    hours: 18,
    material: 'metal',
    brief: 'A dead hull is crossing the lanes off @. She is ours if we can get a line on her.',
    signal: 'There is a light on inside her.',
    bold: {
      word: 'Board her',
      note: 'Find out who is there, and bring her in whole.',
      gain: { credits: 220, kg: 250 },
      hurt: 20,
      won: 'Two of her crew, alive, and a hold worth having.',
      lost: 'The light was a charge. She broke up as we came alongside.',
    },
    steady: {
      word: 'Tow her in sealed',
      note: 'The yard can open her. Her owners get their share.',
      gain: { credits: 100, kg: 150 },
      hurt: 5,
      won: 'She is on the yard, and whoever was in her walked out.',
      lost: 'The line parted and she is gone down-orbit.',
    },
  },
  toll: {
    name: 'The toll post',
    skill: 'guns',
    need: 4,
    hours: 15,
    brief: 'Somebody off @ is charging the small haulers for passage. Shut them down.',
    signal: "They have a hauler's crew aboard and say they will keep them.",
    bold: {
      word: 'Board them',
      note: 'Fast, before they can think about it.',
      gain: { credits: 240, delay: 18 },
      loss: { condition: -6 },
      hurt: 25,
      won: 'The crew are safe and the post is ours.',
      lost: 'They cut and ran. The crew came back in a lifepod.',
    },
    steady: {
      word: 'Talk them off',
      note: 'Let them go, for the crew and the post.',
      gain: { credits: 130 },
      hurt: 5,
      won: 'They took the offer. The lanes are open.',
      lost: 'They talked until dark, and then they were gone.',
    },
  },
  trail: {
    name: 'Follow a raider home',
    skill: 'eyes',
    need: 4,
    hours: 26,
    brief: 'The last raiders left a wake off @, still warm enough to follow.',
    signal: 'She has gone dark behind a rock. We can close, or sit and listen.',
    bold: {
      word: 'Close in',
      note: 'Read her course off her own plates.',
      gain: { zones: 2 },
      hurt: 25,
      won: 'We have her burn to the second.',
      lost: 'She was waiting for us.',
    },
    steady: {
      word: 'Sit and listen',
      note: 'She has to call somebody.',
      gain: { zones: 1 },
      hurt: 5,
      won: 'One call, tight beam, and we had the bearing.',
      lost: 'Not a word from her. She slipped off in the small hours.',
    },
  },
};
// The first two are the same on every flight, one for each sort of ship.
export const firstPostings = ['burst', 'convoy'] as const satisfies readonly PostingKind[];

const HOUR = 3600;
export const POSTINGS = 2;
export const POSTING_EVERY = 14 * HOUR;
export const POSTING_STANDS = 60 * HOUR;
export const OPERATION_SHIPS = 2;
// How long a captain waits for an answer, and how far in she signals.
export const SIGNAL_WINDOW = 3 * HOUR;
export const SIGNAL_AT = 0.4;
// A steady answer is this much likelier to come off than a bold one.
export const STEADY = 0.25;
export const WORKS_MOST = 3;
export const WORKS_PAY = 0.25;

// ── On passage ──────────────────────────────────────────────────────────
// What the task force meets on its way to Ceres. The whole force answers, so
// the ships that were chosen, the van and the formation all count.
export type Answer = Choice & {
  id: string;
  // Untested, an answer always comes off.
  test?: { skill: Skill | 'quiet'; need: number };
  // Who is hurt if it goes wrong: the ship in the van, or the one with most care.
  who?: 'van' | 'care';
};
export const encounterIds = ['shadow', 'mayday'] as const;
export type EncounterId = (typeof encounterIds)[number];
export interface Encounter {
  name: string;
  text: string;
  // Hours after she leaves the Moon.
  after: number;
  answers: Answer[];
  // What happens if nobody answers.
  fallback: string;
}
export const encounters: Record<EncounterId, Encounter> = {
  shadow: {
    name: 'A shadow astern',
    text: 'A drive plume, two hours astern. She turns when we turn.',
    after: 10,
    fallback: 'hold',
    answers: [
      {
        id: 'van',
        word: 'Send the van back',
        note: 'Turn on her before she can count us.',
        test: { skill: 'guns', need: 6 },
        who: 'van',
        gain: { credits: 120, scouted: 25 },
        loss: { delay: -3 },
        hurt: 20,
        won: 'She struck. Her log has the raiders written all through it.',
        lost: 'She had teeth. She is away, and she counted every one of us.',
      },
      {
        id: 'dark',
        word: 'Close up and go dark',
        note: 'Drives down, one wake. A column does it best.',
        test: { skill: 'quiet', need: 4 },
        gain: { delay: 12 },
        loss: { delay: -3 },
        hurt: 0,
        won: 'She ran on past us and lost the track.',
        lost: 'She held the track all night.',
      },
      {
        id: 'hold',
        word: 'Hold course',
        note: 'Let her look. Ceres will hear that we are coming.',
        gain: { delay: -2 },
        hurt: 0,
        won: 'She followed for a day and then burned for the belt.',
        lost: '',
      },
    ],
  },
  mayday: {
    name: 'Mayday',
    text: "A prospector's boat, the Slow Penny, is venting air four hours off our track.",
    after: 44,
    fallback: 'pass',
    answers: [
      {
        id: 'cross',
        word: 'Send a ship across',
        note: 'Patch the hull and bring her in to Ernutet.',
        test: { skill: 'care', need: 5 },
        who: 'care',
        gain: { credits: 90, works: 1 },
        hurt: 10,
        won: 'She is patched and in company. Piazzi Metals will not forget it.',
        lost: 'Her tank let go alongside. We have her crew and not her boat.',
      },
      {
        id: 'pod',
        word: 'Drop her a relief pod',
        note: 'Air and heat enough to reach Ceres by herself.',
        gain: { credits: 40 },
        hurt: 0,
        won: 'She has the pod. Her owner sends what he can.',
        lost: '',
      },
      {
        id: 'pass',
        word: 'Pass it on and sail',
        note: 'Somebody else may be nearer.',
        gain: { condition: -5 },
        hurt: 0,
        won: 'Nobody was nearer. The people at Ernutet have heard.',
        lost: '',
      },
    ],
  },
};
// Being hard to see is a matter of watching well and of the shape they sail in.
export const QUIET: Record<FormationId, number> = { column: 2, screen: 0, wedge: 0, line: -1 };
