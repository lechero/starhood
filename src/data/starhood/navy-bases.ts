import type { NavyBaseId } from '../../lib/world/navy-bases';
import type { Article } from '../encyclopedia/page';

// The pages of the Navy's bases away from Norfolk. Who lies where, how many live there and
// how large each is are in src/lib/world/navy-bases.ts, and the pages read them there.
export const navyBaseArticles: Record<NavyBaseId, Article> = {
  midway: {
    summary:
      'A beehive with a runway. Two combs of cells stand to either side of a tower, and in most of the cells somebody keeps a fighter.',
    sections: [
      {
        title: 'The combs',
        text: [
          'Each comb has nine columns of seven cells, and the one in the middle is left free: that is the way out. A cell is just large enough for a Yellowjacket with her wings folded and a pilot who breathes in. Where the strip under the roof is lit, somebody is at home.',
          'The combs are called A and B. Ask in A which is the better one, and then ask in B.',
        ],
      },
      {
        title: 'Coming home',
        text: [
          'They leave straight out of the comb, one every 19 seconds when a patrol goes out. They come home to the deck in front of the tower, where MIDWAY is written in letters as tall as a block of flats, for anybody who is in doubt. A lift takes them down, and the halls below take them apart.',
          'Whoever misses the deck is fetched by the Gravely, a destroyer that lies next to it for this and for no other reason. Her crew keeps a list of names. It is not secret.',
        ],
      },
      {
        title: 'Why here',
        text: [
          'Halfway is halfway. From here a fighter is as far from the Earth as from trouble, and everybody who flies to the Moon has to come past. Most of them wave.',
        ],
      },
    ],
  },
  'little-creek': {
    summary:
      'The home of the landing craft of the Moon: seven round pads on long stalks, like the leaves of a water lily, with the control room for a flower.',
    sections: [
      {
        title: 'The lily',
        text: [
          'The pads stand at different heights round one stem, so that a lander can come down on any of them without blowing the others off. Each leaf has the notch that every lily has. An engineer says it is for the hoses. The gardener says it is because it is a lily.',
          'On top sit the controllers in a round room with eight petals. The petals give shade. Nobody had asked for petals.',
        ],
      },
      {
        title: 'The Bataan',
        text: [
          'An assault ship lies beside the stem, held by two arms and joined to it by a long gallery. Her Mudskippers go down to Shackleton and are back an hour later. One of them hops from her deck to a pad and back again all day. That is practice, and everybody has to do it, the admiral too.',
        ],
      },
      {
        title: 'The barracks',
        text: [
          'Round the foot of the stem turns a wheel for people who like to stand on something. The crates beside the gallery are gray, and every seventh one is green. There was a plan behind it once.',
        ],
      },
    ],
  },
  'holy-loch': {
    summary: 'A rock that somebody towed behind the Moon, with four pens cut into it for boats that are not there.',
    sections: [
      {
        title: 'The pens',
        text: [
          'The wall of the rock was sawn flat, and behind it are four pens. Three of them have a boat and one is kept free, which annoys everybody who has to share a cabin. The Hake lies outside at a pier of her own. Two of the roofs stand open. The lamps are red, as they are on board, so that nobody has to wait for their eyes. From outside it looks like a fireplace, or like something with its mouth open.',
          'A rock keeps quiet. It does not hum, and it is as cold as everything round it. That is what the boats like about it too.',
        ],
      },
      {
        title: 'The one that comes and goes',
        text: [
          'The Tautog backs out of her pen, turns and is gone. Some time later she is there again. Where she was is a question that is answered with the menu of that week.',
        ],
      },
      {
        title: 'The net',
        text: [
          'In front of the pens hangs a wire net on floats, with a gap in it for the boats. Nothing has ever come. It is mended every spring, and there is a party.',
          'On top of the rock stand a workshop, a crane that can lift a reactor and a tower with very few windows. Craters are older than the Navy and were left as they are.',
        ],
      },
    ],
  },
  bremerton: {
    summary:
      'The yard where the Navy builds its next carrier. Her stern has paint, her middle has plates, and her bow is a row of ribs.',
    sections: [
      {
        title: 'The Saratoga',
        text: [
          'She lies in a frame as long as a street, and she gets shorter on paint the further you look. At her stern she is done and has her name on it. In the middle the plates have their first coat. After that there are only frames, and you can look through her at the stars. She is a sister of the Lexington at Norfolk, and nobody has switched her on yet.',
        ],
      },
      {
        title: 'The dock',
        text: [
          'It is open on the side of the berths, because a visitor who can watch does not ask questions. Two gantries ride over her on rails. One has a plate for her bow on its hook. Along her edge people weld, look at it for a while, and weld again. Each blue spark is somebody with a mortgage.',
        ],
      },
      {
        title: 'The store',
        text: [
          'Plates, frames and four drive bells wait at the far end, and small boats carry them over one at a time. At the other end is a tall hall with its doors open. The yard is the largest of the Navy’s bases by a long way, if you count people, and it has the best canteen behind the Moon.',
        ],
      },
    ],
  },
  ulithi: {
    summary:
      'A harbor for a whole fleet in the shadow of the Earth: a ring of small islands, painted the color of sand, with a carrier in its lagoon.',
    sections: [
      {
        title: 'The ring',
        text: [
          'There is nothing to hold on to behind the Earth, so the Navy brought islands. They hang in a ring with bridges between them. One has tanks, one has sheds, one has radars under white domes, and on an eight-sided raft at the back is the house of the admiral. Two towers stand at the way in, with red buoys on one side and green ones on the other.',
        ],
      },
      {
        title: 'The Wasp',
        text: [
          'The carrier in the lagoon is a sister of the Lexington. Two piers hold her. The Porter lies inside the ring with her, and the Lawrence outside it, always about to go. Four fighters fly round all of it, and the ones who fly in the middle say that it looks like a cake.',
        ],
      },
      {
        title: 'Mog Mog',
        text: [
          'One island has a glass roof, a pool, a bar and palm trees. Landers go over from the deck of the Wasp all day. Everybody gets two cans and has to be back by eight. No officer has ever set foot on it. They have asked.',
        ],
      },
    ],
  },
  rota: {
    summary:
      'The Navy’s guest room at Mars: a curved mole with three destroyers on it, and a yellow line that nobody steps over.',
    sections: [
      {
        title: 'The line',
        text: [
          'By treaty the Earth Navy may keep three ships at Mars, and not four. They lie on the gray part of the mole. Where the yellow line runs across it, the mole turns red, and that part belongs to the Mars Navy. EARTH is written on one side of the line and MARS on the other, for the inspector, who comes by air.',
          'The line is 2.4 meters wide, because one side wanted two and the other wanted three.',
        ],
      },
      {
        title: 'The hut',
        text: [
          'At the bar sits a customs man from Phobos. The bar is up. He has a chair, a stove and a list of things that may not be brought in, and the destroyers bring him coffee, which is on it.',
          'The red part has a pier of its own. It waits for a ship of the Mars Navy with its arms drawn in. None has come so far, and everybody says that it is a question of the diary.',
        ],
      },
      {
        title: 'The light',
        text: [
          'At the end of the mole is a lighthouse, red and white. Ships find the place by radar. They like it all the same.',
        ],
      },
    ],
  },
  adak: {
    summary:
      'A listening post at Callisto. A ring of masts hears everything that is said between there and Saturn, and most of it is about food.',
    sections: [
      {
        title: 'The ring',
        text: [
          'Forty-eight masts stand on a wheel of girders, with wires from one to the next and a second ring inside. The lamp on each flashes just after the one before it, so a light runs round and round. It is for ships that come too close. New people look at it on their first evening, and then they ask for a curtain.',
        ],
      },
      {
        title: 'The house in the middle',
        text: [
          'It has no windows, but for a glass room on top where two people look at nothing all night. Behind the ring stand three great dishes for what comes from farther away. What they have heard so far fills a cellar. A shopping list from Europa is filed under open questions.',
        ],
      },
      {
        title: 'Living there',
        text: [
          'The two halls in front lie under a meter of ice against the radiation of Jupiter. Between them is a shed for the bicycles, and beside them a pad with a lander that is always about to leave. The Bainbridge lies on one side to look after the place. On the other side is the Grayling, a black boat, and she is not there.',
        ],
      },
    ],
  },
  mcmurdo: {
    summary:
      'A town on a slab of ice at Titan, with red huts, a chapel and a tree. At its edge lies a white ship with red crosses.',
    sections: [
      {
        title: 'The ice',
        text: [
          'The slab is two hundred meters thick and came from the rings. Nothing keeps radiation off as cheaply, and it came by itself once somebody had asked it nicely with a tug. Most of it hangs below the edge, as with all ice. On top is snow, which the landers blow into waves.',
        ],
      },
      {
        title: 'The town',
        text: [
          'Two streets of huts, all red so that they can be found again, and one that is green after a long winter. The great dome has the laboratory in it and the only tree for a light hour. The chapel is the one that everybody draws. There is a strip with black flags, because snow is white, and a signpost to everywhere else.',
        ],
      },
      {
        title: 'The Mercy',
        text: [
          'She was built as an assault ship like the Kearsarge. Then somebody noticed that she has a dock, a deck for twelve landers and eighteen hundred beds, and that the only thing wrong with her was the color. Her crosses are lit, as the law says. Two landers go down to Titan for whoever is ill and bring back whoever is well.',
          'She takes anybody, and has never asked for a flag. It is the one base of the Navy that raiders greet.',
        ],
      },
    ],
  },
};
