const functions = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

// ==================== AUCTION CLOSING ====================

/**
 * Cloud Function: Close expired auctions
 * Runs every minute via Cloud Scheduler
 * Marks auctions as ended and creates winner records
 */
exports.closeExpiredAuctions = functions.pubsub
  .schedule('every 1 minutes')
  .onRun(async (context) => {
    try {
      const now = admin.firestore.Timestamp.now();
      
      // Find all active auctions that have ended
      const expiredAuctions = await db
        .collection('auctionItems')
        .where('endTime', '<=', now)
        .where('status', '==', 'active')
        .get();

      console.log(`Found ${expiredAuctions.size} expired auctions`);

      // Process each expired auction
      const batch = db.batch();
      
      for (const auctionDoc of expiredAuctions.docs) {
        const auction = auctionDoc.data();

        // Create winner record if there are bids
        if (auction.highestBidderId && auction.highestBidderId !== 'None') {
          const winnerRef = db.collection('winners').doc();
          batch.set(winnerRef, {
            auctionId: auctionDoc.id,
            itemName: auction.name,
            winningBid: auction.currentPrice,
            winnerId: auction.highestBidderId,
            auctionEndTime: auction.endTime,
            createdAt: admin.firestore.FieldValue.serverTimestamp()
          });

          // Send notification to winner
          await sendNotification(
            auction.highestBidderId,
            `Congratulations! You won the auction for ${auction.name}`,
            'auction_won'
          );
        }

        // Update auction status to ended
        batch.update(auctionDoc.ref, {
          status: 'ended',
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      }

      await batch.commit();
      console.log('Successfully closed expired auctions');
      return null;
    } catch (error) {
      console.error('Error closing expired auctions:', error);
      throw error;
    }
  });

// ==================== BID VALIDATION ====================

/**
 * Cloud Function: Validate and process bids
 * Triggered when a new bid is created
 * Ensures bid integrity and prevents conflicts
 */
exports.validateBid = functions.firestore
  .document('auctionItems/{auctionId}/bids/{bidId}')
  .onCreate(async (snap, context) => {
    try {
      const bid = snap.data();
      const { auctionId } = context.params;

      // Get auction details
      const auctionDoc = await db.collection('auctionItems').doc(auctionId).get();
      
      if (!auctionDoc.exists) {
        throw new Error('Auction not found');
      }

      const auction = auctionDoc.data();

      // Validate bid
      if (bid.bidAmount <= auction.currentPrice) {
        // Reject bid - amount too low
        await snap.ref.update({
          status: 'rejected',
          reason: 'Bid amount is not higher than current price'
        });
        return;
      }

      if (auction.status !== 'active') {
        // Reject bid - auction not active
        await snap.ref.update({
          status: 'rejected',
          reason: 'Auction is not active'
        });
        return;
      }

      const now = admin.firestore.Timestamp.now();
      if (now.toMillis() > auction.endTime.toMillis()) {
        // Reject bid - auction ended
        await snap.ref.update({
          status: 'rejected',
          reason: 'Auction has ended'
        });
        return;
      }

      // Bid is valid - update auction
      await auctionDoc.ref.update({
        currentPrice: bid.bidAmount,
        highestBidderId: bid.bidderId,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Mark bid as accepted
      await snap.ref.update({
        status: 'accepted'
      });

      // Notify previous highest bidder (if any)
      if (auction.highestBidderId && auction.highestBidderId !== 'None' && auction.highestBidderId !== bid.bidderId) {
        await sendNotification(
          auction.highestBidderId,
          `You have been outbid on ${auction.name}. New bid: ₹${bid.bidAmount}`,
          'outbid'
        );
      }

      console.log(`Bid ${bidId} validated and accepted for auction ${auctionId}`);
      return null;
    } catch (error) {
      console.error('Error validating bid:', error);
      throw error;
    }
  });

// ==================== NOTIFICATION SYSTEM ====================

/**
 * Send notification to user
 * Stores notification in Firestore for later retrieval
 */
async function sendNotification(userId, message, type) {
  try {
    // Get user preferences
    const userDoc = await db.collection('users').doc(userId).get();
    
    if (!userDoc.exists) {
      console.warn(`User ${userId} not found`);
      return;
    }

    const user = userDoc.data();
    const preferences = user.notificationPreferences || {};

    // Check if user wants this type of notification
    if (type === 'outbid' && !preferences.outbid) return;
    if (type === 'endingSoon' && !preferences.endingSoon) return;

    // Store notification
    await db.collection('notifications').add({
      userId,
      message,
      type,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    console.log(`Notification sent to ${userId}: ${message}`);
  } catch (error) {
    console.error('Error sending notification:', error);
  }
}

// ==================== AUCTION ENDING SOON ALERTS ====================

/**
 * Cloud Function: Send alerts for auctions ending soon
 * Runs every 5 minutes
 * Notifies users about auctions ending in next 30 minutes
 */
exports.sendEndingSoonAlerts = functions.pubsub
  .schedule('every 5 minutes')
  .onRun(async (context) => {
    try {
      const now = admin.firestore.Timestamp.now();
      const thirtyMinutesFromNow = new admin.firestore.Timestamp(
        now.seconds + 30 * 60,
        now.nanoseconds
      );

      // Find auctions ending soon
      const endingSoonAuctions = await db
        .collection('auctionItems')
        .where('endTime', '<=', thirtyMinutesFromNow)
        .where('endTime', '>', now)
        .where('status', '==', 'active')
        .get();

      console.log(`Found ${endingSoonAuctions.size} auctions ending soon`);

      // Notify highest bidders
      for (const auctionDoc of endingSoonAuctions.docs) {
        const auction = auctionDoc.data();

        if (auction.highestBidderId && auction.highestBidderId !== 'None') {
          await sendNotification(
            auction.highestBidderId,
            `Auction for ${auction.name} is ending soon! Time left: ${getTimeRemaining(auction.endTime)}`,
            'endingSoon'
          );
        }
      }

      return null;
    } catch (error) {
      console.error('Error sending ending soon alerts:', error);
      throw error;
    }
  });

// ==================== UTILITY FUNCTIONS ====================

/**
 * Calculate time remaining for an auction
 */
function getTimeRemaining(endTime) {
  const now = new Date().getTime();
  const end = endTime.toMillis();
  const diff = end - now;

  if (diff <= 0) return 'Ended';

  const minutes = Math.floor(diff / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);

  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}

// ==================== ADMIN OPERATIONS ====================

/**
 * Cloud Function: Create admin user
 * Callable function for creating new admins
 */
exports.createAdmin = functions.https.onCall(async (data, context) => {
  try {
    // Verify caller is admin
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
    }

    const callerDoc = await db.collection('admins').doc(context.auth.uid).get();
    if (!callerDoc.exists) {
      throw new functions.https.HttpsError('permission-denied', 'User is not an admin');
    }

    const { email, password, name } = data;

    // Create Firebase Auth user
    const userRecord = await admin.auth().createUser({
      email,
      password,
      displayName: name
    });

    // Create admin document
    await db.collection('admins').doc(userRecord.uid).set({
      name,
      email,
      role: 'admin',
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    return {
      success: true,
      message: 'Admin created successfully',
      adminId: userRecord.uid
    };
  } catch (error) {
    console.error('Error creating admin:', error);
    throw new functions.https.HttpsError('internal', error.message);
  }
});

// ==================== DATA MIGRATION ====================

/**
 * Cloud Function: Migrate data from MongoDB to Firestore
 * One-time function for data migration
 * Call via: firebase functions:shell > migrateMongoDBToFirestore()
 */
exports.migrateMongoDBToFirestore = functions.https.onCall(async (data, context) => {
  try {
    // Verify caller is admin
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
    }

    const callerDoc = await db.collection('admins').doc(context.auth.uid).get();
    if (!callerDoc.exists) {
      throw new functions.https.HttpsError('permission-denied', 'User is not an admin');
    }

    // This is a placeholder - actual migration would connect to MongoDB
    // and transfer data to Firestore
    
    console.log('Migration started...');
    
    // Example: Migrate users
    // const mongoUsers = await mongoClient.collection('users').find({}).toArray();
    // for (const user of mongoUsers) {
    //   await db.collection('users').doc(user._id.toString()).set({
    //     name: user.name,
    //     email: user.email,
    //     status: user.status,
    //     bio: user.bio || '',
    //     profilePictureUrl: user.profilePictureUrl || '',
    //     notificationPreferences: user.notificationPreferences || {},
    //     createdAt: admin.firestore.Timestamp.fromDate(new Date(user.createdAt || Date.now())),
    //     updatedAt: admin.firestore.Timestamp.fromDate(new Date(user.updatedAt || Date.now()))
    //   });
    // }

    return {
      success: true,
      message: 'Migration completed successfully'
    };
  } catch (error) {
    console.error('Error during migration:', error);
    throw new functions.https.HttpsError('internal', error.message);
  }
});

// ==================== BATCH OPERATIONS ====================

/**
 * Cloud Function: Batch update auction prices
 * Useful for admin operations
 */
exports.batchUpdateAuctions = functions.https.onCall(async (data, context) => {
  try {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
    }

    const callerDoc = await db.collection('admins').doc(context.auth.uid).get();
    if (!callerDoc.exists) {
      throw new functions.https.HttpsError('permission-denied', 'User is not an admin');
    }

    const { auctionIds, updates } = data;
    const batch = db.batch();

    for (const auctionId of auctionIds) {
      const auctionRef = db.collection('auctionItems').doc(auctionId);
      batch.update(auctionRef, {
        ...updates,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }

    await batch.commit();

    return {
      success: true,
      message: `Updated ${auctionIds.length} auctions`
    };
  } catch (error) {
    console.error('Error in batch update:', error);
    throw new functions.https.HttpsError('internal', error.message);
  }
});
