# System Architecture Overview

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Angular Frontend                          │
│  (Real-time Bidding UI, Live Updates, User Dashboard)       │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ↓
┌─────────────────────────────────────────────────────────────┐
│              Firebase SDK (Client-side)                      │
│  (Authentication, Firestore listeners, Real-time updates)   │
└────────────────────┬────────────────────────────────────────┘
                     │
        ┌────────────┼────────────┐
        ↓            ↓            ↓
    ┌────────┐  ┌──────────┐  ┌──────────┐
    │ Auth   │  │Firestore │  │ Storage  │
    │        │  │ Database │  │ (Images) │
    └────────┘  └──────────┘  └──────────┘
                     │
        ┌────────────┼────────────┐
        ↓            ↓            ↓
    ┌──────────┐ ┌──────────┐ ┌──────────┐
    │ Cloud    │ │ Cloud    │ │ Cloud    │
    │Functions │ │Scheduler │ │Firestore │
    │(Bidding) │ │(Closing) │ │(Rules)   │
    └──────────┘ └──────────┘ └──────────┘
```

## Data Flow: Placing a Bid

```
User Places Bid
    ↓
Angular Component validates
    ↓
Firebase SDK sends to Firestore
    ↓
Firestore Security Rules check
    ↓
Cloud Function triggered (validateBid)
    ↓
Transaction: Check bid > currentPrice
    ↓
Update auctionItems document
    ↓
Create bid record in subcollection
    ↓
Real-time listeners notify all clients
    ↓
All users see updated price instantly
```

## Collections & Relationships

```
users/
├── {userId}
│   ├── name
│   ├── email
│   └── notificationPreferences

auctionItems/
├── {auctionId}
│   ├── name
│   ├── currentPrice
│   ├── highestBidderId → users/{userId}
│   ├── endTime
│   └── bids/
│       ├── {bidId}
│       │   ├── bidderId → users/{userId}
│       │   ├── bidAmount
│       │   └── timestamp

winners/
├── {winnerId}
│   ├── auctionId → auctionItems/{auctionId}
│   ├── winnerId → users/{userId}
│   └── winningBid

admins/
├── {adminId}
│   ├── name
│   └── email
```

## Real-Time Update Flow

```
Bid Placed by User A
    ↓
Firestore updated
    ↓
Real-time listeners triggered
    ↓
┌─────────────────────────────────────┐
│ All Connected Clients Notified:     │
├─────────────────────────────────────┤
│ • User A (bidder) - Success message │
│ • User B (previous bidder) - Outbid │
│ • User C (viewer) - Price updated   │
│ • User D (viewer) - Price updated   │
└─────────────────────────────────────┘
    ↓
UI updates instantly (< 1 second)
```

## Security Layers

```
┌─────────────────────────────────────┐
│ Layer 1: Authentication             │
│ (Firebase Auth - Email/Password)    │
└─────────────────────────────────────┘
            ↓
┌─────────────────────────────────────┐
│ Layer 2: Authorization              │
│ (Firestore Security Rules)          │
│ - User can only read own data       │
│ - Only admins can create auctions   │
│ - Only authenticated users can bid  │
└─────────────────────────────────────┘
            ↓
┌─────────────────────────────────────┐
│ Layer 3: Data Validation            │
│ (Cloud Functions)                   │
│ - Bid > current price               │
│ - Auction is active                 │
│ - Auction hasn't ended              │
│ - User is authenticated             │
└─────────────────────────────────────┘
            ↓
┌─────────────────────────────────────┐
│ Layer 4: Atomic Transactions        │
│ (Firestore Transactions)            │
│ - Prevents bid conflicts            │
│ - Ensures data consistency          │
│ - All-or-nothing updates            │
└─────────────────────────────────────┘
```

## Scalability Architecture

```
High Traffic Scenario (1000+ concurrent users)

┌──────────────────────────────────────────┐
│ Load Balancing                           │
│ (Firebase Hosting auto-scales)           │
└──────────────────────────────────────────┘
            ↓
┌──────────────────────────────────────────┐
│ Firestore (Auto-scales)                  │
│ - Handles 1000s of concurrent reads      │
│ - Handles 100s of concurrent writes      │
│ - Automatic sharding                     │
└──────────────────────────────────────────┘
            ↓
┌──────────────────────────────────────────┐
│ Cloud Functions (Auto-scales)            │
│ - Handles 1000s of concurrent requests   │
│ - Automatic instance scaling             │
│ - Cold start optimization                │
└──────────────────────────────────────────┘
            ↓
┌──────────────────────────────────────────┐
│ Real-time Listeners (Efficient)          │
│ - Only sends changed data                │
│ - Batches updates                        │
│ - Reduces bandwidth                      │
└──────────────────────────────────────────┘
```

## Cost Optimization

```
Firestore Pricing Model:
┌─────────────────────────────────────┐
│ Reads:  $0.06 per 100K reads        │
│ Writes: $0.18 per 100K writes       │
│ Deletes: $0.02 per 100K deletes     │
└─────────────────────────────────────┘

Optimization Strategies:
┌─────────────────────────────────────┐
│ 1. Pagination (reduce reads)        │
│ 2. Caching (reduce reads)           │
│ 3. Batch writes (reduce writes)     │
│ 4. Indexes (faster queries)         │
│ 5. TTL policies (auto-delete)       │
└─────────────────────────────────────┘

Estimated Monthly Cost:
┌─────────────────────────────────────┐
│ 50K reads/day:    $0.03/day         │
│ 10K writes/day:   $0.018/day        │
│ Total:            ~$1.50/month      │
└─────────────────────────────────────┘
```

## Deployment Architecture

```
Development
    ↓
┌─────────────────────────────────────┐
│ Local Firebase Emulator             │
│ - Test functions locally            │
│ - Test security rules               │
│ - Test data models                  │
└─────────────────────────────────────┘
    ↓
Staging
    ↓
┌─────────────────────────────────────┐
│ Firebase Staging Project            │
│ - Test with real Firebase           │
│ - Load testing                      │
│ - Security testing                  │
└─────────────────────────────────────┘
    ↓
Production
    ↓
┌─────────────────────────────────────┐
│ Firebase Production Project         │
│ - Live auctions                     │
│ - Real users                        │
│ - Monitoring & alerts               │
└─────────────────────────────────────┘
```

## Monitoring & Observability

```
┌─────────────────────────────────────┐
│ Firebase Console                    │
│ - Firestore usage                   │
│ - Cloud Functions logs              │
│ - Authentication metrics            │
└─────────────────────────────────────┘
            ↓
┌─────────────────────────────────────┐
│ Google Cloud Console                │
│ - Detailed metrics                  │
│ - Performance analysis              │
│ - Cost breakdown                    │
└─────────────────────────────────────┘
            ↓
┌─────────────────────────────────────┐
│ Error Tracking (Sentry)             │
│ - Error rates                       │
│ - Stack traces                      │
│ - User impact                       │
└─────────────────────────────────────┘
            ↓
┌─────────────────────────────────────┐
│ Alerts & Notifications              │
│ - High error rate                   │
│ - Slow response time                │
│ - High costs                        │
│ - Quota exceeded                    │
└─────────────────────────────────────┘
```

## Key Components

### 1. Firebase Service (firebase.service.ts)
- Wrapper around Firebase SDK
- CRUD operations
- Real-time listeners
- Transaction handling

### 2. Auction Bidding Component (auction-bidding.component.ts)
- Real-time UI updates
- Bid placement
- Timer management
- Error handling

### 3. Cloud Functions (index.js)
- Bid validation
- Auction closing
- Notifications
- Admin operations

### 4. Security Rules (firebase-security-rules.txt)
- Authentication checks
- Authorization rules
- Data validation
- Access control

## Performance Targets

```
Metric                  Target      Current
─────────────────────────────────────────
Page Load Time          < 2s        TBD
Bid Placement           < 500ms     TBD
Real-time Update        < 1s        TBD
Uptime                  99.9%       TBD
Error Rate              < 0.1%      TBD
Cost/Month              < $10       TBD
```

## Migration Path

```
Phase 1: Setup (Week 1)
├── Firebase project
├── Firestore collections
├── Security rules
└── Cloud Functions

Phase 2: Migration (Week 2)
├── Data export from MongoDB
├── Data transformation
├── Data import to Firestore
└── Validation

Phase 3: Backend (Week 3)
├── Firebase service
├── API updates
├── Cloud Functions
└── Testing

Phase 4: Frontend (Week 4)
├── Component updates
├── Real-time listeners
├── UI improvements
└── Testing

Phase 5: Deployment (Week 5)
├── Staging deployment
├── Production deployment
├── Monitoring
└── Optimization
```

---

**This architecture ensures:**
- ✅ Real-time updates for all users
- ✅ Safe bid handling (no conflicts)
- ✅ Automatic auction management
- ✅ Scalable to 1000s of users
- ✅ Cost-effective operation
- ✅ Secure data access
- ✅ High availability
