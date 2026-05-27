const mongoose = require('mongoose');
require('dotenv').config({ path: '../backend/.env' });

const Anime = require('../backend/models/Anime');

async function seedAnime() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB");

    const btth = {
      title: "Battle Through The Heavens",
      slug: "battle-through-the-heavens",
      description: "Tang San, one of Tang Sect martial arts clan's most prestigious disciples, jumping from Hell's Peak, finds himself reborn in a different world.",
      poster: "https://images.unsplash.com/photo-1541562232579-512a21360020?q=80&w=1287&auto=format&fit=crop",
      banner: "https://images.unsplash.com/photo-1578632738981-4330c00ce522?auto=format&fit=crop&q=80&w=2070",
      genres: ["Action", "Adventure", "Cultivation"],
      status: "Ongoing",
      releaseYear: 2024
    };

    const exists = await Anime.findOne({ title: btth.title });
    if (!exists) {
      await Anime.create(btth);
      console.log("Successfully added 'Battle Through The Heavens' to your library!");
    } else {
      console.log("'Battle Through The Heavens' already exists in your library.");
    }

    process.exit(0);
  } catch (error) {
    console.error("Error seeding anime:", error);
    process.exit(1);
  }
}

seedAnime();
