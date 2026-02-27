const admin = require('firebase-admin');
const { MongoClient } = require('mongodb');
require('dotenv').config();

// Initialize Firebase Admin
const serviceAccount = require('./firebase-service-account.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

// MongoDB Connection
const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/auctionDB';
const mongoClient = new MongoClient(mongoURI);

// ==================== MIGRATION FUNCTIONS ====================

async function migrateUsers() {
  console.log('\n📦 Starting users migration...');
  try {
    const usersCollection = mongoClient.db('auctionDB').collection('users');
    const users = await usersCollection.find({}).toArray();

    console.log(`Found ${users.length} users to migrate`);

    let migratedCount = 0;
    for (const user of users) {
      const userData = {
        name: user.name,
        email: user.email,
        status: user.status || 'active',
        bio: user.bio || '',
        profilePictureUrl: user.profilePictureUrl || 'https://placehold.co/100x100/334155/E2E8F0?text=Avatar',
        notificationPreferences: user.notificationPreferences || {
          outbid: true,
          endingSoon: true,
          newsletter: false
        },
        createdAt: admin.firestore.Timestamp.fromDate(new Date(user.createdAt || Date.now())),
        updatedAt: admin.firestore.Timestamp.fromDate(new Date(user.updatedAt || Date.now()))
      };

      // Use MongoDB _id as Firestore document ID
      await db.collection('users').doc(user._id.toString()).set(userData);
      migratedCount++;
      console.log(`  ✓ Migrated user: ${user.email}`);
    }

    console.log(`✅ Users migration completed (${migratedCount}/${users.length})\n`);
    return migratedCount;
  } catch (error) {
    console.error('❌ Error migrating users:', error);
    throw error;
  }
}

async function migrateAuctions() {
  console.log('📦 Starting auctions migration...');
  try {
    const auctionsCollection = mongoClient.db('auctionDB').collection('auctionItems');
    const auctions = await auctionsCollection.find({}).toArray();

    console.log(`Found ${auctions.length} auctions to migrate`);

    let migratedCount = 0;
    for (const auction of auctions) {
      const auctionData = {
        name: auction.name,
        description: auction.description,
        imageUrl: auction.imageUrl,
        startingPrice: auction.startingPrice,
        currentPrice: auction.currentPrice,
        highestBidderId: auction.highestBidderId || 'None',
        startTime: admin.firestore.Timestamp.fromDate(new Date(auction.startTime || Date.now())),
        endTime: admin.firestore.Timestamp.fromDate(new Date(auction.endTime || Date.now())),
        status: auction.status || 'active',
        createdBy: auction.createdBy || 'admin',
        createdAt: admin.firestore.Timestamp.fromDate(new Date(auction.createdAt || Date.now())),
        updatedAt: admin.firestore.Timestamp.fromDate(new Date(auction.updatedAt || Date.now()))
      };

      const docRef = await db.collection('auctionItems').add(auctionData);
      migratedCount++;
      console.log(`  ✓ Migrated auction: ${auction.name}`);
    }

    console.log(`✅ Auctions migration completed (${migratedCount}/${auctions.length})\n`);
    return migratedCount;
  } catch (error) {
    console.error('❌ Error migrating auctions:', error);
    throw error;
  }
}

async function migrateWinners() {
  console.log('📦 Starting winners migration...');
  try {
    const winnersCollection = mongoClient.db('auctionDB').collection('winners');
    const winners = await winnersCollection.find({}).toArray();

    console.log(`Found ${winners.length} winners to migrate`);

    let migratedCount = 0;
    for (const winner of winners) {
      const winnerData = {
        auctionId: winner.itemId,
        itemName: winner.itemName,
        winningBid: winner.winningBid,
        winnerId: winner.winnerId,
        auctionEndTime: admin.firestore.Timestamp.fromDate(new Date(winner.auctionEndTime || Date.now())),
        createdAt: admin.firestore.Timestamp.fromDate(new Date(winner.timestamp || Date.now()))
      };

      await db.collection('winners').add(winnerData);
      migratedCount++;
      console.log(`  ✓ Migrated winner: ${winner.itemName}`);
    }

    console.log(`✅ Winners migration completed (${migratedCount}/${winners.length})\n`);
    return migratedCount;
  } catch (error) {
    console.error('❌ Error migrating winners:', error);
    throw error;
  }
}

async function migrateAdmins() {
  console.log('📦 Starting admins migration...');
  try {
    const adminsCollection = mongoClient.db('auctionDB').collection('admins');
    const admins = await adminsCollection.find({}).toArray();

    console.log(`Found ${admins.length} admins to migrate`);

    let migratedCount = 0;
    for (const admin_user of admins) {
      const adminData = {
        name: admin_user.name,
        email: admin_user.email,
        role: 'admin',
        createdAt: admin.firestore.Timestamp.fromDate(new Date(admin_user.createdAt || Date.now()))
      };

      // Use MongoDB _id as Firestore document ID
      await db.collection('admins').doc(admin_user._id.toString()).set(adminData);
      migratedCount++;
      console.log(`  ✓ Migrated admin: ${admin_user.email}`);
    }

    console.log(`✅ Admins migration completed (${migratedCount}/${admins.length})\n`);
    return migratedCount;
  } catch (error) {
    console.error('❌ Error migrating admins:', error);
    throw error;
  }
}

// ==================== MAIN MIGRATION ====================

async function runMigration() {
  try {
    console.log('\n🚀 Starting MongoDB to Firestore migration...\n');
    console.log('═'.repeat(50));

    await mongoClient.connect();
    console.log('✅ Connected to MongoDB\n');

    // Run migrations in order
    const userCount = await migrateUsers();
    const auctionCount = await migrateAuctions();
    const winnerCount = await migrateWinners();
    const adminCount = await migrateAdmins();

    console.log('═'.repeat(50));
    console.log('\n✅ Migration completed successfully!\n');
    console.log('📊 Summary:');
    console.log(`  • Users: ${userCount}`);
    console.log(`  • Auctions: ${auctionCount}`);
    console.log(`  • Winners: ${winnerCount}`);
    console.log(`  • Admins: ${adminCount}`);
    console.log('\n📋 Next steps:');
    console.log('  1. Verify data in Firebase Console');
    console.log('  2. Update your application to use Firebase SDK');
    console.log('  3. Deploy Cloud Functions');
    console.log('  4. Test the application thoroughly');
    console.log('  5. Decommission MongoDB (after 30 days)\n');

  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await mongoClient.close();
    process.exit(0);
  }
}

// Run migration
runMigration();
