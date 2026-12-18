// Question banks and round builders. Levels: 0 Warm-up, 1 Classic, 2 Champion.
import { NAMES } from './art.js';

export const LEVELS = ['Warm-up', 'Classic', 'Champion'];
export const GAMES = {
  zoom: { name: 'Zoomed-in pictures', blurb: 'A picture starts close up and slowly zooms out. Answer fast for more points.' },
  anagram: { name: 'Anagrams', blurb: 'Unscramble the Christmas word and pick it from four answers.' },
  quiz: { name: 'Christmas quiz', blurb: 'Multiple-choice Christmas questions.' },
  imposter: { name: 'Imposter', blurb: 'Everyone gets a secret card except the imposters. Give a one-word clue, then vote.' },
};

const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export { shuffle };

// [word, hint]. Warm-up hints are picture keys.
const ANAGRAM = [
  [['STAR', 'star'], ['TREE', 'tree'], ['BELL', 'bell'], ['GIFT', 'gift'], ['SNOW', 'snowflake'], ['CANE', 'candycane'], ['SOCK', 'stocking'], ['HOLLY', 'holly'], ['CANDLE', 'candle'], ['HAT', 'santahat'], ['MITTEN', 'mitten'], ['WREATH', 'wreath']],
  [['SANTA', 'He comes down the chimney'], ['SLEIGH', 'Reindeer pull it'], ['CANDLE', 'It has a little flame'], ['ANGEL', 'It can sit on top of the tree'], ['CAROL', 'A Christmas song'], ['TINSEL', 'Sparkly strings for the tree'], ['WREATH', 'A green ring for the door'], ['MITTEN', 'Keeps your hand warm'], ['ELVES', 'Father Christmas\'s helpers'], ['COOKIE', 'A sweet biscuit'], ['CHIMNEY', 'Smoke goes up it'], ['PRESENT', 'A gift'], ['SNOWMAN', 'Built from snow'], ['REINDEER', 'They have antlers'], ['STOCKING', 'Hang it up for small gifts'], ['CHINCHIN', 'Crunchy party snack']],
  [['CHRISTMAS', 'The whole holiday'], ['MISTLETOE', 'A plant hung above doorways'], ['GINGERBREAD', 'Spiced biscuit'], ['NUTCRACKER', 'A wooden soldier that opens nuts'], ['POINSETTIA', 'A red Christmas plant'], ['ORNAMENT', 'Hung on the tree'], ['SNOWFLAKE', 'No two are the same'], ['DECEMBER', 'The month of Christmas'], ['NATIVITY', 'The scene of Jesus being born'], ['BETHLEHEM', 'The town of the nativity'], ['CELEBRATION', 'A big happy event'], ['FRANKINCENSE', 'A gift from the wise men'], ['SHEPHERDS', 'They watched their flocks'], ['FESTIVITIES', 'Parties and celebrations'], ['DECORATIONS', 'Lights, tinsel and baubles']],
];

// [question, correct, wrong, wrong, wrong]
const QUIZ = [
  [
    ['What colour is Father Christmas\'s suit?', 'Red', 'Blue', 'Green', 'Yellow'],
    ['What do we often put on top of a Christmas tree?', 'A star', 'A shoe', 'A spoon', 'A fish'],
    ['Which animals pull Father Christmas\'s sleigh?', 'Reindeer', 'Lions', 'Cows', 'Ducks'],
    ['What is a snowman made of?', 'Snow', 'Sand', 'Rice', 'Paper'],
    ['In which month is Christmas?', 'December', 'June', 'March', 'August'],
    ['Christmas Day is on December the...', '25th', '1st', '10th', '31st'],
    ['What do we give each other at Christmas?', 'Presents', 'Homework', 'Rocks', 'Socks full of sand'],
    ['Who helps Father Christmas make toys?', 'Elves', 'Dragons', 'Pirates', 'Dinosaurs'],
    ['What colour is a Christmas tree usually?', 'Green', 'Purple', 'Orange', 'Black'],
    ['What do we sing at Christmas?', 'Carols', 'Times tables', 'The alphabet backwards', 'Nothing'],
    ['A candy cane looks like which letter?', 'J', 'O', 'X', 'M'],
    ['Where was baby Jesus laid after he was born?', 'In a manger', 'In a boat', 'In a car', 'In a tree'],
    ['What do people hang up for small presents?', 'Stockings', 'Umbrellas', 'Pots', 'Shoelaces'],
    ['Which of these is cold and white?', 'Snow', 'Fire', 'Jollof rice', 'Sunshine'],
    ['What shines brightly on the tree?', 'Lights', 'Pillows', 'Shoes', 'Plates'],
  ],
  [
    ['In which town was Jesus born?', 'Bethlehem', 'Nazareth', 'Jerusalem', 'Rome'],
    ['What gifts did the wise men bring?', 'Gold, frankincense and myrrh', 'Gold, silver and bronze', 'Toys, sweets and books', 'Bread, fish and wine'],
    ['What is the day after Christmas called?', 'Boxing Day', 'Gift Day', 'Snow Day', 'Family Day'],
    ['What date is Christmas Eve?', '24 December', '23 December', '26 December', '31 December'],
    ['Father Christmas is also called...', 'Santa Claus', 'Uncle Sam', 'Mr Frost', 'King Winter'],
    ['Where does Father Christmas live in the stories?', 'The North Pole', 'The South Pole', 'The Moon', 'A desert'],
    ['What is a nativity?', 'The story of Jesus\'s birth', 'A type of cake', 'A Christmas game', 'A snowstorm'],
    ['How many days of Christmas are in the famous song?', '12', '10', '7', '25'],
    ['What colour are holly berries?', 'Red', 'Blue', 'White', 'Yellow'],
    ['Which plant with red leaves is popular at Christmas?', 'Poinsettia', 'Rose', 'Cactus', 'Bamboo'],
    ['In the famous song, which reindeer has a shiny red nose?', 'Rudolph', 'Dasher', 'Comet', 'Blitzen'],
    ['Singers who go from house to house at Christmas are...', 'Carollers', 'Bakers', 'Drummers', 'Waiters'],
    ['What does the French word "Noël" mean?', 'Christmas', 'Snow', 'Star', 'Gift'],
    ['How many reindeer pull the sleigh in the old poem, not counting Rudolph?', '8', '6', '10', '12'],
    ['Which country is the Christmas tree tradition usually said to come from?', 'Germany', 'Brazil', 'Japan', 'Egypt'],
  ],
  [
    ['Who wrote "A Christmas Carol"?', 'Charles Dickens', 'William Shakespeare', 'Roald Dahl', 'J.K. Rowling'],
    ['What is the grumpy main character in "A Christmas Carol" called?', 'Ebenezer Scrooge', 'Bob Cratchit', 'Tiny Tim', 'Jacob Marley'],
    ['How do you say "Merry Christmas" in Spanish?', 'Feliz Navidad', 'Joyeux Noël', 'Buon Natale', 'Frohe Weihnachten'],
    ['"Joyeux Noël" means Merry Christmas in which language?', 'French', 'Italian', 'German', 'Portuguese'],
    ['How many points does a snowflake usually have?', '6', '5', '8', '4'],
    ['What are the four weeks before Christmas called?', 'Advent', 'Lent', 'Epiphany', 'Pentecost'],
    ['What does the word "Advent" mean?', 'Coming or arrival', 'Candle', 'Gift', 'Winter'],
    ['The wise men are also known as the...', 'Magi', 'Pharaohs', 'Prophets', 'Disciples'],
    ['Which Roman emperor ordered the census in the Christmas story?', 'Caesar Augustus', 'Julius Caesar', 'Nero', 'Constantine'],
    ['The real St Nicholas lived in a town that is now in which country?', 'Turkey', 'Finland', 'Canada', 'Iceland'],
    ['Which country sends London a giant Christmas tree every year?', 'Norway', 'Sweden', 'Germany', 'Canada'],
    ['Christmas trees are usually which kind of tree?', 'Evergreen', 'Mango', 'Palm', 'Baobab'],
    ['The word "Christmas" comes from which language?', 'Old English', 'Latin', 'Greek', 'French'],
    ['"Silent Night" was first written in which language?', 'German', 'English', 'French', 'Italian'],
    ['Which gospels in the Bible tell the Christmas story?', 'Matthew and Luke', 'Mark and John', 'Only John', 'Only Mark'],
  ],
];

export const IMP_WORDS = [['Christmas tree', 'decoration'], ['Star', 'decoration'], ['Tinsel', 'decoration'], ['Bauble', 'decoration'], ['Wreath', 'decoration'], ['Fairy lights', 'decoration'], ['Stocking', 'decoration'], ['Jollof rice', 'food'], ['Chin chin', 'food'], ['Cookies', 'food'], ['Christmas cake', 'food'], ['Candy cane', 'sweet'], ['Hot chocolate', 'drink'], ['Father Christmas', 'person'], ['Elf', 'character'], ['Angel', 'character'], ['Reindeer', 'animal'], ['Snowman', 'character'], ['Present', 'thing'], ['Sleigh', 'thing'], ['Bell', 'thing'], ['Candle', 'thing'], ['Christmas card', 'thing'], ['Wrapping paper', 'thing'], ['Church', 'place'], ['North Pole', 'place'], ['Bethlehem', 'place']];
export const IMP_PAIRS = [['star', 'snowflake'], ['tree', 'wreath'], ['bell', 'bauble'], ['stocking', 'mitten'], ['candle', 'candycane'], ['gift', 'stocking'], ['santahat', 'mitten'], ['holly', 'wreath']];

const SCRAMBLE_BLOCK = new Set(['SATAN']);
function scramble(w) {
  if (new Set(w).size < 2) return w;
  let s, t = 0;
  do { s = shuffle(w.split('')).join(''); t++; } while ((s === w || SCRAMBLE_BLOCK.has(s)) && t < 60);
  return s;
}

function withOptions(correct, pool) {
  const wrong = shuffle(pool.filter(x => x !== correct)).slice(0, 3);
  const options = shuffle([correct, ...wrong]);
  return { options, correct: options.indexOf(correct) };
}

// Builds a round. Each question: { kind, art?, letters?, hint?, text?, options[4], correct }
export function buildRound(game, level, count) {
  if (game === 'zoom') {
    const keys = shuffle(Object.keys(NAMES)).slice(0, count);
    const all = Object.values(NAMES);
    return keys.map(k => ({ kind: 'zoom', art: k, ...withOptions(NAMES[k], all) }));
  }
  if (game === 'anagram') {
    const bank = ANAGRAM[level];
    const words = bank.map(x => x[0]);
    return shuffle(bank).slice(0, count).map(([w, h]) => {
      // Decoys close in length make it a real puzzle.
      const near = words.filter(x => x !== w && Math.abs(x.length - w.length) <= 2);
      const pool = near.length >= 3 ? near : words;
      return { kind: 'anagram', letters: scramble(w), art: level === 0 ? h : null, hint: level === 1 ? h : null, ...withOptions(w, pool) };
    });
  }
  if (game === 'quiz') {
    return shuffle(QUIZ[level]).slice(0, count).map(([q, ...ans]) => {
      const options = shuffle(ans);
      return { kind: 'quiz', text: q, options, correct: options.indexOf(ans[0]) };
    });
  }
  return [];
}

export const bankSize = (game, level) => game === 'zoom' ? Object.keys(NAMES).length : game === 'anagram' ? ANAGRAM[level].length : game === 'quiz' ? QUIZ[level].length : 0;
