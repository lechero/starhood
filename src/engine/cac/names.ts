// What the controller calls the groups of hostile craft. A name given once
// stays with its group for the whole fight, so that "Lead group" in a call, on
// the plot and in a list is always the same people.

const names = ['Lead', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth'];
interface Known {
  id: string;
  name: string;
  members: Set<number>;
}
export class GroupNames {
  private known: Known[] = [];

  /** Names for these groups, nearest first. Each is a list of ids. The larger
   * part of a group that comes apart keeps the name, and the nearer one of
   * two that are as large. */
  call(groups: readonly (readonly number[])[]): Pick<Known, 'id' | 'name'>[] {
    const found: (Known | undefined)[] = groups.map(() => undefined);
    // Two groups can join and part again. The name of the one that was
    // swallowed waits with its members until then.
    for (const known of this.known) {
      let best = -1,
        most = 0;
      groups.forEach((ids, i) => {
        if (found[i]) return;
        const shared = ids.filter((id) => known.members.has(id)).length;
        if (shared > most) {
          most = shared;
          best = i;
        }
      });
      if (best >= 0) found[best] = known;
    }
    groups.forEach((ids, i) => (found[i] ??= this.name(ids)));
    const waiting = this.known.filter((known) => !found.includes(known));
    return groups.map((ids, i) => {
      const known = found[i]!;
      const own = ids.filter((id) => !waiting.some((other) => other.members.has(id)));
      if (own.length) known.members = new Set(own);
      return { id: known.id, name: known.name };
    });
  }
  private name(ids: readonly number[]): Known {
    const taken = new Set(this.known.map((k) => k.name));
    const free = names.map((n) => n + ' group').find((n) => !taken.has(n));
    const known = {
      id: 'C' + (this.known.length + 1),
      name: free ?? 'Group ' + (this.known.length + 1),
      members: new Set(ids),
    };
    this.known.push(known);
    return known;
  }
}

const books = new WeakMap<object, GroupNames>();
export function callsigns(fight: object, groups: readonly (readonly number[])[]) {
  let book = books.get(fight);
  if (!book) books.set(fight, (book = new GroupNames()));
  return book.call(groups);
}
