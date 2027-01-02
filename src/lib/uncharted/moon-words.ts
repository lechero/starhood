import type { MoonTown } from './moon-office';

// What the harbour masters say across the counter when they let ground on a
// moon. Each keeps the habit they have at the harbour: Petra Ilves weighs,
// Lucan Mbeki gives the time first, Solveig Marchbank reads the dose, and Ebbe
// Haugland has the haze. `words.ts` hangs these on the voices they have there.

/** Why there is a cabinet here at all, and why it is with this person. */
export const groundGreetings: Record<MoonTown, string> = {
  shackleton: 'The cabinet was the heaviest thing on that tanker, so they left it with me. I let ground to companies. A company does not fly away from a hole.',
  'phobos-yard': 'The cabinet came in at six this morning with two moons in it, and nobody else here would sign for it. So it became a duty. I do duties.',
  callisto: 'They gave the cabinet to whoever reads the badges. Each paper in it has two numbers, Captain: what is in the ground, and what the place does to you.',
  titan: 'The cabinet came up with the ferry. Half of what is in it lies under the haze, and I am the one who goes there. So I have the key.',
};
interface Ground { paper: [string]; assay: [string]; above: [string]; assayed: [string]; claim: [string]; back: [string]; empty: [string]; gone: [string]; limit: [string]; short: [string] }
export const groundVoices: Record<MoonTown, Ground> = {
  shackleton: {
    paper: ['I will read it to you. It is a light paper for a heavy piece of ground.'],
    assay: ['They weighed the core twice. This is what it came to.'],
    above: ['It came out heavier than the paper. The seller has scales too, Captain.'],
    assayed: ['That one was on the scales already. It gets no heavier the second time.'],
    claim: ['Yours. It is the heaviest thing you ever bought here, and it stays where it is.'],
    back: ['I take the paper back. What is still in the ground has its weight, and I pay for that.'],
    empty: ['Nothing of any weight is left in it. Then the paper weighs nothing either. No charge.'],
    gone: ['That paper is not in my drawer. I would have felt the weight.'],
    limit: ['You carry eight of these. That is weight enough for one company.'],
    short: ['That ground weighs more than your purse does. I have both in front of me.'],
  },
  'phobos-yard': {
    paper: ['It is {time}. I read what is written, and then you decide. In that order.'],
    assay: ['It is {time}. The core is back, and so is the man who drilled it. Here are the figures.'],
    above: ['It is {time}. There is more in it than was written. By tomorrow the seller will have read that too.'],
    assayed: ['It is {time}. That was done and logged. We do not do a thing twice to be sure of it.'],
    claim: ['It is {time}. The ground is yours from this minute. Tie everything down. Nothing stays put out there by itself.'],
    back: ['It is {time}. Returned in good order and entered. The office pays for what you left.'],
    empty: ['It is {time}. Nothing left in it. You finished a job. Most people only stop.'],
    gone: ['It is {time}. That paper is not on today’s sheet, and I only have the sheet.'],
    limit: ['It is {time}. Eight is what one command can hold. I have seen what happens at nine.'],
    short: ['It is {time}. You cannot pay for that ground. It will be there when you can. It goes round every eight hours.'],
  },
  callisto: {
    paper: ['I read you the ore. The dose you read yourself. It is the number in red.'],
    assay: ['The core is back. It had a bigger dose than you will ever have, and it says this.'],
    above: ['There is more in it than they wrote. That is the one dose around here I like to see go up.'],
    assayed: ['That core was read already. Reading it again only gives somebody a dose.'],
    claim: ['It is yours. Send machines first and people last, and send me every dose.'],
    back: ['I take it back. The ground keeps its dose, and you keep the change.'],
    empty: ['Nothing left in it but the dose. No charge for that.'],
    gone: ['That paper is not in the cabinet. Somebody took too large a dose there, and they stopped selling.'],
    limit: ['Eight is the dose, Captain. More ground than that is not good for anybody.'],
    short: ['Ground with a dose like that is cheap, Captain. Your purse is still the smaller of the two.'],
  },
  titan: {
    paper: ['I read it to you as it is written. Whoever wrote it could not see anything either, for the haze.'],
    assay: ['The sample came up out of the haze this morning. This is what it says.'],
    above: ['There is more down there than they saw through the haze. The seller will hear of it tomorrow.'],
    assayed: ['We had a sample of that already. The haze has not put anything new in since.'],
    claim: ['It is yours. Follow the lamp down through the haze. Where your feet get wet, that is it.'],
    back: ['I take the paper back. The ground never left. Nobody would have seen it go, in that haze.'],
    empty: ['Empty. I can look right through it, which is more than I can say of the haze.'],
    gone: ['That paper is not in the cabinet. I would say it is in the haze, but I say that of everything.'],
    limit: ['Eight deeds. I lose count after that myself, and I have only the haze to look at.'],
    short: ['I held your purse up to the light. It is clearer than the haze, and as empty.'],
  },
};
