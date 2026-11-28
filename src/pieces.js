export const COLORWAYS = {
  ink: { label: 'ink', garment: '#151515', print: 'chalk' },
  bone: { label: 'bone', garment: '#e9e4d8', print: 'ink' },
};

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const TEE_GUIDE = {
  head: ['', 'body length', 'body width', 'sleeve'],
  rows: [['XS', 64, 49, 19], ['S', 67, 52, 20], ['M', 70, 55, 21], ['L', 73, 58, 22], ['XL', 76, 61, 23], ['XXL', 78, 64, 24]],
};

export const PIECES = [
  {
    id: 'mg-01',
    name: 'loser tee',
    kind: 'UT graphic t-shirt',
    price: 14.9,
    views: [{ garment: 'tee', art: 'perso', at: 'chest' }],
    colorways: ['ink'],
    sizes: SIZES,
    guide: TEE_GUIDE,
    story: 'The face from the Loser cover, copied stroke for stroke from the notebook page. Big on the chest, lined paper inside the neck tape.',
    material: '100% cotton jersey. Machine wash cold, inside out.',
    with: ['mg-04', 'mg-06'],
  },
  {
    id: 'mg-02',
    name: 'dead again tee',
    kind: 'UT graphic t-shirt',
    price: 14.9,
    views: [
      { garment: 'tee', art: 'chat', at: 'pocket' },
      { garment: 'tee', art: 'chat', at: 'back', back: true },
    ],
    colorways: ['ink'],
    sizes: SIZES,
    guide: TEE_GUIDE,
    story: 'The sleeping cat from the Dead Again EP. Small on the pocket, full size across the back, for the people sitting behind you.',
    material: '100% cotton jersey. Machine wash cold, inside out.',
    with: ['mg-03', 'mg-06'],
  },
  {
    id: 'mg-03',
    name: 'rose long sleeve',
    kind: 'long sleeve t-shirt',
    price: 19.9,
    views: [{ garment: 'longsleeve', art: 'rose', at: 'sleeve' }],
    colorways: ['ink'],
    sizes: SIZES,
    guide: {
      head: ['', 'body length', 'body width', 'sleeve'],
      rows: [['XS', 64, 48, 58], ['S', 67, 51, 60], ['M', 70, 54, 62], ['L', 73, 57, 64], ['XL', 76, 60, 66], ['XXL', 78, 63, 67]],
    },
    story: 'The rose from i hate the way that you treated me, its stem running down the left sleeve like a doodle that got out of hand.',
    material: '100% cotton jersey. Machine wash cold, inside out.',
    with: ['mg-02', 'mg-06'],
  },
  {
    id: 'mg-04',
    name: 'margins hoodie',
    kind: 'sweat pullover hoodie',
    price: 39.9,
    featured: true,
    views: [{ garment: 'hoodie', art: 'perso', at: 'badge' }],
    colorways: ['ink'],
    sizes: SIZES,
    guide: {
      head: ['', 'body length', 'body width', 'sleeve'],
      rows: [['XS', 63, 52, 56], ['S', 66, 55, 58], ['M', 69, 58, 60], ['L', 72, 61, 62], ['XL', 75, 64, 64], ['XXL', 77, 67, 65]],
    },
    story: 'The piece the capsule is built around. Plain outside, a small stitched face on the chest, and the hood lined with ruled notebook paper so the margins are always with you.',
    material: 'Cotton blend fleece, brushed inside. Machine wash cold.',
    with: ['mg-01', 'mg-06'],
  },
  {
    id: 'mg-05',
    name: 'room pants',
    kind: 'flannel pajama pants',
    price: 29.9,
    featured: true,
    views: [{ garment: 'pants' }],
    colorways: ['ink'],
    sizes: SIZES,
    guide: {
      head: ['', 'waist', 'inseam', 'leg opening'],
      rows: [['XS', 64, 74, 24], ['S', 68, 76, 25], ['M', 72, 78, 26], ['L', 76, 80, 27], ['XL', 80, 82, 28], ['XXL', 84, 83, 29]],
    },
    story: 'For the bedroom, late, with the TV still on. Wide black and white flannel check pants, an elastic drawstring waist and ruled notebook paper inside the waistband. Already look slept in.',
    material: '100% cotton flannel. Wash cold.',
    with: ['mg-01', 'mg-06'],
  },
  {
    id: 'mg-06',
    name: 'L beanie',
    kind: 'knit beanie',
    price: 12.9,
    views: [{ garment: 'beanie' }],
    colorways: ['bone'],
    sizes: ['one size'],
    guide: { head: ['', 'height', 'width'], rows: [['one size', 22, 21]] },
    story: 'The loser sign, stitched on the fold. Index and thumb, one letter, no explanation.',
    material: 'Acrylic rib knit. Hand wash.',
    with: ['mg-04', 'mg-05'],
  },
];

export const PHOTOS = {
  'mg-01': { print: ['perso', [0.2773, 0.1911, 0.4628, 0.789]], worn: '/img/worn/mg-01.webp', face: [0.475, 0.085, 0.055, 0.08], products: [['/img/products/mg-01-front.webp', 'front']] },
  'mg-02': { print: ['chat', [0.5882, 0.241, 0.1137, 0.1951]], worn: '/img/worn/mg-02.webp', products: [['/img/products/mg-02-back.webp', 'back'], ['/img/products/mg-02-front.webp', 'front']] },
  'mg-03': { print: ['rose', [0.7129, 0.1785, 0.2707, 0.7388], null, 0.35], worn: '/img/worn/mg-03.webp', face: [0.483, 0.075, 0.05, 0.08], products: [['/img/products/mg-03-front.webp', 'front']] },
  'mg-04': { print: ['perso', [0.575, 0.4051, 0.0848, 0.1041]], worn: '/img/worn/mg-04.webp', face: [0.495, 0.13, 0.055, 0.15], products: [['/img/products/mg-04-front.webp', 'front'], ['/img/products/mg-04-hood.webp', 'hood lining']] },
  'mg-05': { worn: '/img/worn/mg-05.webp', face: [0.488, 0.065, 0.052, 0.085], products: [['/img/products/mg-05-front.webp', 'front']] },
  'mg-06': { print: ['L', [0.41, 0.56, 0.23, 0.3], 'dark'], worn: '/img/worn/mg-06.jpg', face: [0.3, 0.33, 0.33, 0.17], square: true, products: [['/img/products/mg-06-front.webp', 'front'], ['/img/products/mg-06-detail.webp', 'detail']] },
};

export const byId = (id) => PIECES.find((piece) => piece.id === id);

export const price = (value) => `€${value.toFixed(2)}`;
