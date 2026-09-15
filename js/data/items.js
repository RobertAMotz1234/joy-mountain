/**
 * items.js — fake inventory data.
 *
 * TEMPORARY. Later this same list arrives from the database instead of
 * being typed here. The card-building code never needs to know the
 * difference — it just gets an array either way.
 *
 * Shape follows docs/inventory-spec.md. The card only uses the first
 * five fields; the rest are for the detail view we build next.
 */

export const items = [
  {
    id: 'mountain-honey',
    name: 'Mountain Honey',
    shortDescription: 'Raw local honey',
    price: 12.00,
    image: 'images/mountain-honey.jpg',
    availability: 'in_stock',

    // --- detail view fields ---
    fullDescription:
      'Unfiltered, unpasteurized wildflower honey from our own hives. ' +
      'Because it is raw, it will crystallize over time — that is a sign ' +
      'it has not been heat-treated. Set the jar in warm water to return ' +
      'it to liquid.',
    size: '16 oz jar',
    category: 'homegrown',
    origin: 'Harvested from our hives on the north ridge, August 2026',
    ingredients: ['Raw wildflower honey'],
    images: [
      'images/mountain-honey-2.jpg',
      'images/mountain-honey-3.jpg'
    ],
    notes: 'Not recommended for children under one year old.'
  },
  {
    id: 'goat-milk-soap',
    name: 'Goat Milk Soap',
    shortDescription: 'Lavender and oatmeal',
    price: 7.50,
    image: 'images/goat-milk-soap.jpg',
    availability: 'in_stock',

    fullDescription:
      'Cold-process soap made in small batches with milk from our herd. ' +
      'Gentle enough for sensitive skin, with ground oatmeal for a light scrub.',
    size: '4.5 oz bar',
    category: 'handmade',
    origin: 'Made on the farm in small batches, cured six weeks',
    ingredients: ['Goat milk', 'Olive oil', 'Coconut oil', 'Lye', 'Lavender essential oil', 'Ground oatmeal'],
    images: ['images/goat-milk-soap-2.jpg']
  },
  {
    id: 'apple-butter',
    name: 'Apple Butter',
    shortDescription: 'Slow-cooked, no added pectin',
    price: 9.00,
    image: 'images/apple-butter.jpg',
    availability: 'low',

    fullDescription:
      'Cooked down over eight hours until dark and spreadable. ' +
      'Sweetened lightly — the apples do most of the work.',
    size: '12 oz jar',
    category: 'homegrown',
    origin: 'Made from our orchard windfalls, September 2026',
    ingredients: ['Apples', 'Cane sugar', 'Cinnamon', 'Cloves', 'Lemon juice']
  },
  {
    id: 'beeswax-candles',
    name: 'Beeswax Candles',
    shortDescription: 'Pair of hand-dipped tapers',
    price: 16.00,
    image: 'images/beeswax-candles.jpg',
    availability: 'in_stock',

    fullDescription:
      'Hand-dipped from wax rendered off our own frames. Burns clean with ' +
      'a faint honey scent and no added fragrance.',
    size: '2 tapers, 10 in each',
    category: 'handmade',
    origin: 'Dipped by hand from our own rendered beeswax',
    ingredients: ['100% beeswax', 'Cotton wick']
  },
  {
    id: 'herb-salt',
    name: 'Garden Herb Salt',
    shortDescription: 'Rosemary, thyme, and sage',
    price: 6.00,
    image: 'images/herb-salt.jpg',
    availability: 'out_of_stock',

    fullDescription:
      'Herbs cut from the kitchen garden, dried and ground with coarse sea ' +
      'salt. Good on potatoes, eggs, and roast chicken.',
    size: '4 oz tin',
    category: 'homegrown',
    origin: 'Herbs grown and dried in our kitchen garden',
    ingredients: ['Sea salt', 'Rosemary', 'Thyme', 'Sage', 'Garlic']
  },
  {
    id: 'wool-dryer-balls',
    name: 'Wool Dryer Balls',
    shortDescription: 'Set of three, undyed',
    price: 14.00,
    image: 'images/wool-dryer-balls.jpg',
    availability: 'in_stock',

    fullDescription:
      'Felted from raw wool. They soften laundry and cut drying time ' +
      'without dryer sheets. Lasts for roughly a thousand loads.',
    size: 'Set of 3',
    category: 'handmade',
    origin: 'Felted by hand from locally sourced wool',
    ingredients: ['100% wool']
  }
];
