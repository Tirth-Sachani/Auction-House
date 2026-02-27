# MongoDB to Firestore Data Migration Guide

## Overview

This guide provides step-by-step instructions to migrate your auction system data from MongoDB to Firebase Firestore.

---

## Prerequisites

1. MongoDB database running with auction data
2. Firebase project created and Firestore enabled
3. Node.js installed
4. Firebase Admin SDK installed

---

## Step 1: Install Required Packages

```bash
npm install firebase-admin mongodb dotenv
```

---

## Step 2: Create Migration Script

Create a file `migrate.js` in your project root:

```javascript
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

async function migrateUsers() {
  console.log('Starting users migration...');
  try {
    const usersCollection = mongoClient.db('auctionDB').collection('users');
    const users = await usersCollection.find({}).toArray();

    console.log(`Found ${users.length} users to migrate`);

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
      console.log(`✓ Migrated user: ${user.email}`);
    }

    console.log('✓ Users migration completed\n');
  } catch (error) {
    console.error('Error migrating users:', error);
    throw error;
  }
}

async function migrateAuctions() {
  console.log('Starting auctions migration...');
  try {
    const auctionsCollection = mongoClient.db('auctionDB').collection('auctionItems');
    const auctions = await auctionsCollection.find({}).toArray();

    console.log(`Found ${auctions.length} auctions to migrate`);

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
      console.log(`✓ Migrated auction: ${auction.name} (ID: ${docRef.id})`);
    }

    console.log('✓ Auctions migration completed\n');
  } catch (error) {
    console.error('Error migrating auctions:', error);
    throw error;
  }
}

async function migrateWinners() {
  console.log('Starting winners migration...');
  try {
    const winnersCollection = mongoClient.db('auctionDB').collection('winners');
    const winners = await winnersCollection.find({}).toArray();

    console.log(`Found ${winners.length} winners to migrate`);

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
      console.log(`✓ Migrated winner: ${winner.itemName}`);
    }

    console.log('✓ Winners migration completed\n');
  } catch (error) {
    console.error('Error migrating winners:', error);
    throw error;
  }
}

async function migrateAdmins() {
  console.log('Starting admins migration...');
  try {
    const adminsCollection = mongoClient.db('auctionDB').collection('admins');
    const admins = await adminsCollection.find({}).toArray();

    console.log(`Found ${admins.length} admins to migrate`);

    for (const admin_user of admins) {
      const adminData = {
        name: admin_user.name,
        email: admin_user.email,
        role: 'admin',
        createdAt: admin.firestore.Timestamp.fromDate(new Date(admin_user.createdAt || Date.now()))
      };

      // Use MongoDB _id as Firestore document ID
      await db.collection('admins').doc(admin_user._id.toString()).set(adminData);
      console.log(`✓ Migrated admin: ${admin_user.email}`);
    }

    console.log('✓ Admins migration completed\n');
  } catch (error) {
    console.error('Error migrating admins:', error);
    throw error;
  }
}

async function runMigration() {
  try {
    console.log('🚀 Starting MongoDB to Firestore migration...\n');

    await mongoClient.connect();
    console.log('✓ Connected to MongoDB\n');

    // Run migrations in order
    await migrateUsers();
    await migrateAdmins();
    await migrateAuctions();
    await migrateWinners();

    console.log('✅ Migration completed successfully!');
    console.log('\nNext steps:');
    console.log('1. Verify data in Firebase Console');
    console.log('2. Update your application to use Firebase SDK');
    console.log('3. Deploy Cloud Functions');
    console.log('4. Test the application thoroughly');

  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await mongoClient.close();
    process.exit(0);
  }
}

// Run migration
runMigration();
```

---

## Step 3: Get Firebase Service Account Key

1. Go to Firebase Console > Project Settings > Service Accounts
2. Click "Generate New Private Key"
3. Save as `firebase-service-account.json` in your project root
4. Add to `.gitignore`:
   ```
   firebase-service-account.json
   .env
   ```

---

## Step 4: Create .env File

```env
MONGODB_URI=mongodb://localhost:27017/auctionDB
FIREBASE_PROJECT_ID=your-project-id
```

---

## Step 5: Run Migration

```bash
node migrate.js
```

Expected output:
```
🚀 Starting MongoDB to Firestore migration...

✓ Connected to MongoDB

Starting users migration...
Found 5 users to migrate
✓ Migrated user: user1@example.com
✓ Migrated user: user2@example.com
...
✓ Users migration completed

Starting admins migration...
Found 1 admins to migrate
✓ Migrated admin: admin@test.com
✓ Admins migration completed

Starting auctions migration...
Found 10 auctions to migrate
✓ Migrated auction: Vintage Watch (ID: abc123...)
...
✓ Auctions migration completed

Starting winners migration...
Found 3 winners to migrate
✓ Migrated winner: Vintage Watch
...
✓ Winners migration completed

✅ Migration completed successfully!
```

---

## Step 6: Verify Migration

### Check Users Collection
```javascript
// In Firebase Console > Firestore
db.collection('users').get().then(snapshot => {
  console.log(`Total users: ${snapshot.size}`);
});
```

### Check Auctions Collection
```javascript
db.collection('auctionItems').get().then(snapshot => {
  console.log(`Total auctions: ${snapshot.size}`);
});
```

### Check Data Integrity
```javascript
// Verify a specific user
db.collection('users').doc('user-id').get().then(doc => {
  console.log(doc.data());
});
```

---

## Step 7: Rollback Plan (If Needed)

If migration fails or you need to rollback:

1. **Delete Firestore data**:
   ```bash
   firebase firestore:delete --all --yes
   ```

2. **Fix issues** in migration script

3. **Re-run migration**:
   ```bash
   node migrate.js
   ```

---

## Step 8: Post-Migration Tasks

### 1. Update Backend API

Replace MongoDB calls with Firestore:

```javascript
// OLD (MongoDB)
const user = await User.findById(userId);

// NEW (Firestore)
const userDoc = await db.collection('users').doc(userId).get();
const user = userDoc.data();
```

### 2. Update Frontend

Replace HTTP calls with Firebase SDK:

```typescript
// OLD (HTTP)
this.http.get('/api/auctions').subscribe(auctions => {
  this.auctions = auctions;
});

// NEW (Firebase)
this.firebaseService.listenToActiveAuctions(auctions => {
  this.auctions = auctions;
});
```

### 3. Deploy Cloud Functions

```bash
cd cloud-functions
firebase deploy --only functions
```

### 4. Test All Features

- [ ] User registration
- [ ] User login
- [ ] Auction creation
- [ ] Bid placement
- [ ] Real-time bid updates
- [ ] Auction closing
- [ ] Winner declaration

---

## Troubleshooting

### Issue: "Permission denied" errors

**Solution**: Check Firebase security rules and ensure service account has proper permissions.

### Issue: Data not appearing in Firestore

**Solution**: 
1. Check migration script console output
2. Verify MongoDB connection
3. Check Firebase project ID in service account

### Issue: Timestamp conversion errors

**Solution**: Ensure all dates are converted to Firestore Timestamps:
```javascript
admin.firestore.Timestamp.fromDate(new Date(mongoDate))
```

### Issue: Large dataset migration timeout

**Solution**: Implement batch processing:
```javascript
const batchSize = 100;
for (let i = 0; i < users.length; i += batchSize) {
  const batch = db.batch();
  const chunk = users.slice(i, i + batchSize);
  
  for (const user of chunk) {
    batch.set(db.collection('users').doc(user._id.toString()), userData);
  }
  
  await batch.commit();
}
```

---

## Performance Optimization

### For Large Datasets (>10,000 records):

1. **Use batch writes**:
   ```javascript
   const batch = db.batch();
   // Add up to 500 operations
   await batch.commit();
   ```

2. **Implement pagination**:
   ```javascript
   const pageSize = 1000;
   for (let i = 0; i < totalRecords; i += pageSize) {
     // Process page
   }
   ```

3. **Monitor Firestore usage**:
   - Check Firebase Console > Usage
   - Monitor read/write operations
   - Optimize queries

---

## Cost Estimation

### Migration Costs:
- **Reads**: ~$0.06 per 100K reads
- **Writes**: ~$0.18 per 100K writes

### Example (10,000 records):
- 10,000 reads (verify data): ~$0.006
- 40,000 writes (4 collections): ~$0.072
- **Total**: ~$0.08

---

## Next Steps

1. ✅ Complete migration
2. ✅ Verify data integrity
3. ✅ Update application code
4. ✅ Deploy Cloud Functions
5. ✅ Test thoroughly
6. ✅ Monitor performance
7. ✅ Decommission MongoDB (after 30 days)

---

## Support

For issues or questions:
1. Check Firebase documentation
2. Review security rules
3. Check Cloud Functions logs
4. Monitor Firestore usage

---

## References

- [Firebase Admin SDK](https://firebase.google.com/docs/database/admin/start)
- [Firestore Data Types](https://firebase.google.com/docs/firestore/manage-data/data-types)
- [Batch Writes](https://firebase.google.com/docs/firestore/manage-data/transactions)
- [Migration Best Practices](https://firebase.google.com/docs/firestore/solutions/migrate-from-sql)
