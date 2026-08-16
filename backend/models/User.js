const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  watchlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Anime' }],
  history: [{
    animeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Anime' },
    episodeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Episode' },
    watchedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

// Async middleware — mongoose 9 does not pass a `next` callback to async
// hooks, so the password is hashed via the returned promise instead.
userSchema.pre('save', async function () {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 10);
  }
});

userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
