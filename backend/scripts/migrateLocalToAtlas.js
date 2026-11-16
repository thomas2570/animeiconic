/**
 * migrateLocalToAtlas.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Copies all Anime, Episode, User, and Comment data from your local MongoDB
 * (127.0.0.1:27017/donghua_db) to your MongoDB Atlas Cloud database.
 *
 * Usage:
 *   node scripts/migrateLocalToAtlas.js "<YOUR_MONGODB_ATLAS_URI>"
 * ─────────────────────────────────────────────────────────────────────────────
 */

const dns = require('dns');
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch(e) {}
const { MongoClient } = require('mongodb');

const LOCAL_URI = process.env.LOCAL_MONGO_URI || 'mongodb://127.0.0.1:27017/donghua_db';
const TARGET_URI = process.argv[2] || process.env.TARGET_MONGODB_URI;

if (!TARGET_URI) {
  console.error('\n❌ Please provide your MongoDB Atlas connection string!');
  console.log('Usage: node scripts/migrateLocalToAtlas.js "<ATLAS_CONNECTION_STRING>"\n');
  process.exit(1);
}

async function migrate() {
  console.log('────────────────────────────────────────────────────────────');
  console.log('🚀 Starting Data Migration: Local PC ➔ MongoDB Atlas');
  console.log('────────────────────────────────────────────────────────────');

  let localClient, targetClient;

  try {
    console.log('🔌 Connecting to Local MongoDB (127.0.0.1:27017/donghua_db)...');
    localClient = new MongoClient(LOCAL_URI);
    await localClient.connect();
    const localDb = localClient.db();

    console.log('🔌 Connecting to MongoDB Atlas Cloud...');
    targetClient = new MongoClient(TARGET_URI);
    await targetClient.connect();
    const targetDb = targetClient.db();

    const collections = ['animes', 'episodes', 'users', 'comments'];

    for (const colName of collections) {
      console.log(`\n📦 Migrating collection: "${colName}"...`);
      const count = await localDb.collection(colName).countDocuments();

      if (count === 0) {
        console.log(`   ℹ️ No documents found in "${colName}". Skipping.`);
        continue;
      }

      console.log(`   Found ${count} documents locally. Transferring...`);

      const cursor = localDb.collection(colName).find({});
      const batchSize = 1000;
      let batch = [];
      let transferred = 0;

      while (await cursor.hasNext()) {
        const doc = await cursor.next();
        batch.push(doc);

        if (batch.length >= batchSize) {
          const ops = batch.map((item) => ({
            replaceOne: {
              filter: { _id: item._id },
              replacement: item,
              upsert: true,
            },
          }));
          await targetDb.collection(colName).bulkWrite(ops, { ordered: false });
          transferred += batch.length;
          console.log(`   Progress: ${transferred} / ${count} documents uploaded...`);
          batch = [];
        }
      }

      if (batch.length > 0) {
        const ops = batch.map((item) => ({
          replaceOne: {
            filter: { _id: item._id },
            replacement: item,
            upsert: true,
          },
        }));
        await targetDb.collection(colName).bulkWrite(ops, { ordered: false });
        transferred += batch.length;
        console.log(`   Progress: ${transferred} / ${count} documents uploaded.`);
      }

      console.log(`✅ Collection "${colName}" migrated successfully! (${transferred} total)`);
    }

    console.log('\n════════════════════════════════════════════════════════════');
    console.log('🎉 Migration Complete! All data is now live on MongoDB Atlas!');
    console.log('════════════════════════════════════════════════════════════\n');
  } catch (err) {
    console.error('\n❌ Migration Error:', err.message);
  } finally {
    if (localClient) await localClient.close();
    if (targetClient) await targetClient.close();
    process.exit(0);
  }
}

migrate();
