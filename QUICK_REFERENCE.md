# Firebase Real-Time Bidding - Quick Reference Guide

## Quick Setup (5 minutes)

### 1. Install Firebase
```bash
npm install firebase
```

### 2. Initialize Firebase
```typescript
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
```

### 3. Deploy Cloud Functions
```bash
cd cloud-functions
npm install
firebase deploy --only functions
```

---

## Common Code Snippets

### Register User
```typescript
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { setDoc, doc, Timestamp } from 'firebase/firestore';

async function registerUser(email: string, password: string, name: string) {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  
  await setDoc(doc(db, 'users', userCredential.user.uid), {
    name,
    email,
    status: 'active',
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now()
  });
}
```

### Login User
```typescript
import { signInWithEmailAndPassword } from 'firebase/auth';

async function loginUser(email: string, password: string) {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  return userCredential.user;
}
```

### Create Auction
```typescript
import { addDoc, collection, Timestamp } from 'firebase/firestore';

async function createAuction(
  name: string,
  description: string,
  imageUrl: string,
  startingPrice: number,
  durationInMinutes: number
) {
  const now = Timestamp.now();
  const endTime = new Timestamp(
    now.seconds + durationInMinutes * 60,
    now.nanoseconds
  );

  const docRef = await addDoc(collection(db, 'auctionItems'), {
    name,
    description,
    imageUrl,
    startingPrice,
    currentPrice: startingPrice,
    highestBidderId: 'None',
    startTime: now,
    endTime,
    status: 'active',
    createdAt: now,
    updatedAt: now
  });

  return docRef.id;
}
```

### Place Bid (with Transaction)
```typescript
import { runTransaction, doc, Timestamp } from 'firebase/firestore';

async function placeBid(auctionId: string, bidderId: string, bidAmount: number) {
  const auctionRef = doc(db, 'auctionItems', auctionId);

  return await runTransaction(db, async (transaction) => {
    const auctionDoc = await transaction.get(auctionRef);
    
    if (!auctionDoc.exists()) {
      throw new Error('Auction not found');
    }

    const auction = auctionDoc.data();

    // Validation
    if (bidAmount <= auction.currentPrice) {
      throw new Error('Bid must be higher than current price');
    }

    if (auction.status !== 'active') {
      throw new Error('Auction is not active');
    }

    // Update auction
    transaction.update(auctionRef, {
      currentPrice: bidAmount,
      highestBidderId: bidderId,
      updatedAt: Timestamp.now()
    });

    return { success: true, newPrice: bidAmount };
  });
}
```

### Listen to Auction Updates (Real-time)
```typescript
import { onSnapshot, doc } from 'firebase/firestore';

function listenToAuction(auctionId: string, callback: (auction: any) => void) {
  return onSnapshot(doc(db, 'auctionItems', auctionId), (doc) => {
    if (doc.exists()) {
      callback(doc.data());
    }
  });
}

// Usage
const unsubscribe = listenToAuction('auction-id', (auction) => {
  console.log('Auction updated:', auction);
  // Update UI with new auction data
});

// Cleanup
unsubscribe();
```

### Listen to Bids (Real-time)
```typescript
import { onSnapshot, collection, query, orderBy, limit } from 'firebase/firestore';

function listenToBids(auctionId: string, callback: (bids: any[]) => void) {
  const q = query(
    collection(db, 'auctionItems', auctionId, 'bids'),
    orderBy('timestamp', 'desc'),
    limit(50)
  );

  return onSnapshot(q, (snapshot) => {
    const bids = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    callback(bids);
  });
}

// Usage
const unsubscribe = listenToBids('auction-id', (bids) => {
  console.log('Bids updated:', bids);
  // Update UI with new bids
});
```

### Get Active Auctions
```typescript
import { getDocs, collection, query, where, orderBy } from 'firebase/firestore';

async function getActiveAuctions() {
  const q = query(
    collection(db, 'auctionItems'),
    where('status', 'in', ['active', 'disabled']),
    orderBy('createdAt', 'desc')
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
}
```

### Get User Profile
```typescript
import { getDoc, doc } from 'firebase/firestore';

async function getUserProfile(userId: string) {
  const userDoc = await getDoc(doc(db, 'users', userId));
  if (userDoc.exists()) {
    return userDoc.data();
  }
  return null;
}
```

### Update User Profile
```typescript
import { updateDoc, doc, Timestamp } from 'firebase/firestore';

async function updateUserProfile(userId: string, updates: any) {
  await updateDoc(doc(db, 'users', userId), {
    ...updates,
    updatedAt: Timestamp.now()
  });
}
```

---

## Angular Integration

### Inject Firebase Service
```typescript
import { Injectable } from '@angular/core';
import { FirebaseService } from './services/firebase.service';

@Component({
  selector: 'app-auction',
  template: `...`
})
export class AuctionComponent implements OnInit {
  constructor(private firebaseService: FirebaseService) {}

  ngOnInit() {
    this.firebaseService.listenToActiveAuctions((auctions) => {
      this.auctions = auctions;
    });
  }
}
```

### Use Signals for Reactive Updates
```typescript
import { signal, effect } from '@angular/core';

export class AuctionComponent {
  auctions = signal<Auction[]>([]);
  selectedAuction = signal<Auction | null>(null);

  constructor() {
    // Auto-update when auction changes
    effect(() => {
      console.log('Auction changed:', this.selectedAuction());
    });
  }
}
```

---

## Security Rules Quick Reference

### Allow authenticated users to read their own data
```firestore
allow read: if request.auth.uid == userId;
```

### Allow admins only
```firestore
allow write: if isAdmin();
```

### Validate bid amount
```firestore
allow create: if request.resource.data.bidAmount > getAuction(auctionId).currentPrice;
```

### Prevent updates to sensitive fields
```firestore
allow update: if !request.resource.data.diff(resource.data).affectedKeys().hasAny(['status', 'createdAt']);
```

---

## Cloud Functions Quick Reference

### Trigger on document create
```javascript
exports.onBidCreated = functions.firestore
  .document('auctionItems/{auctionId}/bids/{bidId}')
  .onCreate(async (snap, context) => {
    const bid = snap.data();
    // Process bid
  });
```

### Trigger on schedule
```javascript
exports.closeAuctions = functions.pubsub
  .schedule('every 1 minutes')
  .onRun(async (context) => {
    // Close expired auctions
  });
```

### Callable function
```javascript
exports.placeBid = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be logged in');
  }
  
  // Process bid
  return { success: true };
});
```

---

## Debugging Tips

### Enable Firestore Logging
```typescript
import { enableLogging } from 'firebase/firestore';

enableLogging(true);
```

### Check Security Rules
```
Firebase Console > Firestore > Rules > Simulate
```

### Monitor Cloud Functions
```
Firebase Console > Functions > Logs
```

### Check Firestore Usage
```
Firebase Console > Firestore > Usage
```

---

## Performance Tips

### 1. Use Pagination
```typescript
const q = query(
  collection(db, 'bids'),
  orderBy('timestamp', 'desc'),
  limit(50)
);
```

### 2. Index Common Queries
```
Firebase Console > Firestore > Indexes > Create Index
```

### 3. Batch Writes
```typescript
const batch = writeBatch(db);
batch.set(doc1, data1);
batch.update(doc2, data2);
await batch.commit();
```

### 4. Unsubscribe from Listeners
```typescript
ngOnDestroy() {
  this.unsubscribe();
}
```

---

## Cost Optimization

### Reduce Reads
- Use pagination
- Cache data on client
- Use batch reads

### Reduce Writes
- Batch multiple updates
- Use transactions
- Avoid unnecessary updates

### Monitor Usage
```
Firebase Console > Firestore > Usage
```

---

## Troubleshooting

### "Permission denied" Error
- Check security rules
- Verify user is authenticated
- Check user ID matches

### "Document not found" Error
- Verify document ID
- Check collection name
- Ensure data was created

### Real-time updates not working
- Check listener is active
- Verify security rules allow read
- Check browser console for errors

### High costs
- Review query patterns
- Add indexes
- Implement pagination
- Cache data

---

## Useful Links

- [Firebase Documentation](https://firebase.google.com/docs)
- [Firestore Best Practices](https://firebase.google.com/docs/firestore/best-practices)
- [Security Rules Guide](https://firebase.google.com/docs/firestore/security/start)
- [Cloud Functions Guide](https://firebase.google.com/docs/functions)
- [Firebase Console](https://console.firebase.google.com)

---

## Command Reference

```bash
# Initialize Firebase
firebase init

# Deploy all
firebase deploy

# Deploy only functions
firebase deploy --only functions

# Deploy only Firestore rules
firebase deploy --only firestore:rules

# View logs
firebase functions:log

# Test locally
firebase emulators:start

# Delete project
firebase projects:list
firebase projects:delete PROJECT_ID
```

---

## File Structure

```
project/
├── src/
│   ├── app/
│   │   ├── services/
│   │   │   └── firebase.service.ts
│   │   ├── components/
│   │   │   └── auction-bidding.component.ts
│   │   └── app.ts
│   └── environments/
│       └── environment.ts
├── cloud-functions/
│   ├── index.js
│   └── package.json
├── firebase.json
├── firestore.rules
├── firestore.indexes.json
└── README.md
```

---

## Next Steps

1. ✅ Set up Firebase project
2. ✅ Install Firebase SDK
3. ✅ Create Firestore collections
4. ✅ Set up security rules
5. ✅ Deploy Cloud Functions
6. ✅ Migrate data from MongoDB
7. ✅ Update Angular components
8. ✅ Test real-time bidding
9. ✅ Deploy to production
10. ✅ Monitor and optimize

---

**Last Updated**: February 2, 2026
**Version**: 1.0
