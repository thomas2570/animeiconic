const raw = [
  {
    "day": "Monday",
    "animes": [
      "Renegade Immortal",
      "The Eternal Supreme : Li Yunxiao",
      "Lingwu Continent",
      "Under the Gate",
      "Delta: Creator Player",
      "Swallowed star",
      "To Be Winner"
    ]
  },
  {
    "day": "Tuesday",
    "animes": [
      "Aliens Among Immortals",
      "A Will Eternal Season 4",
      "Shrouding the Heavens",
      "Gu An",
      "Ascendants of the Nine Suns",
      "Swallowed star"
    ]
  },
  {
    "day": "Wednesday",
    "animes": [
      "Urban Miracle Doctor",
      "Slay the Gods Season 2",
      "Big Brother",
      "The Supreme Dantian",
      "Raised by Demons: Panda Li",
      "Under the Gate",
      "A Will Eternal Season 4",
      "Shrouding the Heavens"
    ]
  },
  {
    "day": "Thursday",
    "animes": [
      "Primeval Overlord",
      "Slay the Gods Season 2",
      "Perfect World",
      "Ever Night",
      "Against the Gods",
      "My Tomb Can Nourish Cultivation",
      "Oriental Martial Academy",
      "Alchemy Supreme",
      "Aliens Among Immortals",
      "Big Brother",
      "Peerless battle spirit"
    ]
  },
  {
    "day": "Friday",
    "animes": [
      "Divine Love 2",
      "Soul Land 2 The Peerless Tang Clan",
      "The Demon hunter",
      "The Great Ruler",
      "The Great Ruler: Chibi Version",
      "Lingwu Continent",
      "Stay Low Profile, Sect Chief",
      "Perfect World"
    ]
  },
  {
    "day": "Saturday",
    "animes": [
      "A Mortal's Journey to Immortality",
      "Beyond Time’s Gaze",
      "A Good Day to Ascend",
      "The Eternal Supreme : Li Yunxiao",
      "Soul Land 2 The Peerless Tang Clan",
      "Battle Through the Heavens Season 5"
    ]
  },
  {
    "day": "Sunday",
    "animes": [
      "Renegade Immortal",
      "Tales of Herding Gods",
      "Urban Miracle Doctor",
      "Primeval Overlord",
      "Golden Curse",
      "In Search of Gods",
      "Beyond Time’s Gaze",
      "Memory Management Bureau",
      "Battle Through the Heavens Season 5"
    ]
  }
];

const explicitMap = {
  'Renegade Immortal': 'Sunday',
  'The Eternal Supreme : Li Yunxiao': 'Saturday',
  'Urban Miracle Doctor': 'Sunday',
  'Primeval Overlord': 'Sunday',
  'Beyond Time’s Gaze': 'Saturday',
  'Battle Through the Heavens Season 5': 'Saturday',
  'Soul Land 2 The Peerless Tang Clan': 'Saturday',
  'Perfect World': 'Friday',
  'Swallowed star': 'Tuesday',
  'Shrouding the Heavens': 'Wednesday',
  'A Will Eternal Season 4': 'Wednesday',
  'Slay the Gods Season 2': 'Wednesday',
  'Big Brother': 'Thursday',
  'Under the Gate': 'Monday',
  'Lingwu Continent': 'Friday',
  'Aliens Among Immortals': 'Tuesday'
};

const finalSchedule = [];

for (const schedule of raw) {
  const animes = [];
  for (const anime of schedule.animes) {
    if (explicitMap[anime]) {
      if (explicitMap[anime] === schedule.day) {
        animes.push(anime);
      }
    } else {
      // If not explicitly mapped, check if it appears elsewhere.
      let lastAppearance = null;
      for (const s of raw) {
        if (s.animes.includes(anime)) lastAppearance = s.day;
      }
      if (lastAppearance === schedule.day) {
        animes.push(anime);
      }
    }
  }
  finalSchedule.push({ day: schedule.day, animes });
}

console.log(JSON.stringify(finalSchedule, null, 2));
