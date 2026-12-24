// The lantern quest chain: six stages that send the player across every biome.
// Pure data plus small helpers; game.js owns the state, render-hud.js draws the tracker.

export const QUESTS = [
  {
    id: 'elder', title: 'The Dimming', giver: 'Elder Maren',
    objective: 'Talk to Elder Maren in Lantern Village',
    detail: 'The Great Lantern is fading. Maren knows why.',
    target: { x: 1500, y: 1900 }, need: 1,
  },
  {
    id: 'shards', title: 'Ember Shards', giver: 'Elder Maren',
    objective: 'Gather 5 ember shards from the meadow',
    detail: 'Orange shards glow near paths and flowers. Walk over them.',
    target: { x: 1900, y: 1700 }, need: 5,
  },
  {
    id: 'windmill', title: 'The Miller\'s Lens', giver: 'Miller Tobin',
    objective: 'Carry the shards to Miller Tobin at Windmill Hill',
    detail: 'Follow the north road. Bramble the horse is faster than feet.',
    target: { x: 2380, y: 1180 }, need: 1,
  },
  {
    id: 'beacons', title: 'Three Beacons', giver: 'Miller Tobin',
    objective: 'Light the 3 road beacons',
    detail: 'Press E at each beacon. The map route shows the way.',
    target: { x: 3180, y: 1750 }, need: 3,
  },
  {
    id: 'moonherb', title: 'Moonherb for the Climb', giver: 'Warden Sella',
    objective: 'Pick 3 moonherbs in the Frostveil snow',
    detail: 'Pale blue herbs grow below the shrine. Wolves hunt at night.',
    target: { x: 3850, y: 760 }, need: 3,
  },
  {
    id: 'shrine', title: 'Light the Great Lantern', giver: 'Warden Sella',
    objective: 'Climb to the Great Lantern Shrine and press E',
    detail: 'Cross the whole vale, then wake the light above it.',
    target: { x: 3980, y: 560 }, need: 1,
  },
];

export const DIALOGUE = {
  maren: [
    ['Elder Maren', 'You came at dusk, lantern-bearer. Our Great Lantern dims a little more each night.'],
    ['Elder Maren', 'Gather five ember shards from the meadow, then take them north to Tobin at the windmill.'],
    ['Elder Maren', 'Ride Bramble if you like — she knows every road in the vale. Press E beside her.'],
  ],
  tobin: [
    ['Miller Tobin', 'Ember shards! And still warm. I can grind these into a lens for the beacons.'],
    ['Miller Tobin', 'Light the three road beacons — lighthouse, stone circle, Greywatch Tower. E, at each one.'],
    ['Miller Tobin', 'When all three burn, the old road to the shrine will show itself on your map.'],
  ],
  sella: [
    ['Warden Sella', 'Three beacons burning. I have not seen that since I was your age.'],
    ['Warden Sella', 'Pick three moonherbs in the snow below the shrine, then climb and light the Great Lantern.'],
    ['Warden Sella', 'Mind the wolves after dark. Your staff answers with Space, or a click.'],
  ],
  villager: [
    ['Pip the baker', 'Fresh rolls! The road east leads to the Stone Circle, if your feet are itching.'],
    ['Old Fen', 'Mirror Lake is calm today. Take the boat at the dock — E to board, E to step ashore.'],
    ['Runa the smith', 'Chests hide in odd corners. Oasis, cave, arch — someone left good coin in each.'],
    ['Little Ash', 'I saw a fox by the pines! And deer! The whole vale is awake if you look.'],
  ],
};

export function questAt(stage) { return QUESTS[Math.min(stage, QUESTS.length - 1)]; }

export function objectiveLine(stage, progress) {
  if (stage >= QUESTS.length) return 'The vale is lit. Roam free, lantern-bearer.';
  const q = QUESTS[stage];
  return q.need > 1 ? `${q.objective}  (${progress}/${q.need})` : q.objective;
}
