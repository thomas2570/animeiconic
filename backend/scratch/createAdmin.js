require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  // Manually hash the password (bypass the pre-save hook issue in inline scripts)
  const db = mongoose.connection.db;
  const collection = db.collection('users');

  // Check if admin already exists
  const existing = await collection.findOne({ email: 'admin@donghua.com' });
  if (existing) {
    console.log('Admin already exists!');
    console.log('  Email:', existing.email);
    console.log('  Role :', existing.role);
    await mongoose.disconnect();
    return process.exit(0);
  }

  const hashedPassword = await bcrypt.hash('Admin@1234', 10);

  const result = await collection.insertOne({
    name: 'Admin',
    email: 'admin@donghua.com',
    password: hashedPassword,
    role: 'admin',
    watchlist: [],
    history: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  console.log('\n✅ Admin account created successfully!');
  console.log('─────────────────────────────────────');
  console.log('  Email    : admin@donghua.com');
  console.log('  Password : Admin@1234');
  console.log('  Role     : admin');
  console.log('  Login at : http://localhost:3000/login');
  console.log('─────────────────────────────────────\n');

  await mongoose.disconnect();
  process.exit(0);
}).catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
