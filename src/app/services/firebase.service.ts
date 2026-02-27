import { Injectable } from '@angular/core';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  Auth,
  User as FirebaseUser
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
  writeBatch,
  runTransaction,
  Firestore,
  QueryConstraint,
  onSnapshot,
  Unsubscribe,
  addDoc,
  updateDoc,
  deleteDoc
} from 'firebase/firestore';

// Firebase Configuration
const firebaseConfig = {
  apiKey: 'YOUR_API_KEY',
  authDomain: 'your-project.firebaseapp.com',
  projectId: 'your-project-id',
  storageBucket: 'your-project.appspot.com',
  messagingSenderId: 'YOUR_MESSAGING_SENDER_ID',
  appId: 'YOUR_APP_ID'
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Interfaces
export interface User {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'suspended';
  bio?: string;
  profilePictureUrl?: string;
  notificationPreferences?: {
    outbid: boolean;
    endingSoon: boolean;
    newsletter: boolean;
  };
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AuctionItem {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  startingPrice: number;
  currentPrice: number;
  highestBidderId: string;
  startTime: Timestamp;
  endTime: Timestamp;
  status: 'active' | 'ended' | 'disabled';
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Bid {
  id: string;
  bidderId: string;
  bidAmount: number;
  timestamp: Timestamp;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface Winner {
  id: string;
  auctionId: string;
  itemName: string;
  winningBid: number;
  winnerId: string;
  auctionEndTime: Timestamp;
  createdAt: Timestamp;
}

@Injectable({
  providedIn: 'root'
})
export class FirebaseService {
  private auth: Auth = auth;
  private db: Firestore = db;
  private unsubscribers: Unsubscribe[] = [];

  constructor() {}

  // ==================== AUTHENTICATION ====================

  /**
   * Register a new user
   */
  async registerUser(email: string, password: string, name: string): Promise<User> {
    try {
      const userCredential = await createUserWithEmailAndPassword(this.auth, email, password);
      const firebaseUser = userCredential.user;

      const userData: User = {
        id: firebaseUser.uid,
        name,
        email,
        status: 'active',
        bio: '',
        profilePictureUrl: 'https://placehold.co/100x100/334155/E2E8F0?text=Avatar',
        notificationPreferences: {
          outbid: true,
          endingSoon: true,
          newsletter: false
        },
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      };

      await setDoc(doc(this.db, 'users', firebaseUser.uid), userData);
      return userData;
    } catch (error) {
      throw new Error(`Registration failed: ${error}`);
    }
  }

  /**
   * Login user
   */
  async loginUser(email: string, password: string): Promise<FirebaseUser> {
    try {
      const userCredential = await signInWithEmailAndPassword(this.auth, email, password);
      return userCredential.user;
    } catch (error) {
      throw new Error(`Login failed: ${error}`);
    }
  }

  /**
   * Logout user
   */
  async logoutUser(): Promise<void> {
    try {
      // Unsubscribe from all real-time listeners
      this.unsubscribers.forEach(unsub => unsub());
      this.unsubscribers = [];
      
      await signOut(this.auth);
    } catch (error) {
      throw new Error(`Logout failed: ${error}`);
    }
  }

  /**
   * Get current authenticated user
   */
  getCurrentUser(): FirebaseUser | null {
    return this.auth.currentUser;
  }

  /**
   * Listen to auth state changes
   */
  onAuthStateChanged(callback: (user: FirebaseUser | null) => void): Unsubscribe {
    return onAuthStateChanged(this.auth, callback);
  }

  // ==================== USER OPERATIONS ====================

  /**
   * Get user profile by ID
   */
  async getUserProfile(userId: string): Promise<User | null> {
    try {
      const userDoc = await getDoc(doc(this.db, 'users', userId));
      if (userDoc.exists()) {
        return { id: userDoc.id, ...userDoc.data() } as User;
      }
      return null;
    } catch (error) {
      throw new Error(`Failed to fetch user profile: ${error}`);
    }
  }

  /**
   * Update user profile
   */
  async updateUserProfile(userId: string, updates: Partial<User>): Promise<void> {
    try {
      await updateDoc(doc(this.db, 'users', userId), {
        ...updates,
        updatedAt: Timestamp.now()
      });
    } catch (error) {
      throw new Error(`Failed to update user profile: ${error}`);
    }
  }

  /**
   * Get all users (admin only)
   */
  async getAllUsers(): Promise<User[]> {
    try {
      const querySnapshot = await getDocs(collection(this.db, 'users'));
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
    } catch (error) {
      throw new Error(`Failed to fetch users: ${error}`);
    }
  }

  /**
   * Delete user (admin only)
   */
  async deleteUser(userId: string): Promise<void> {
    try {
      await deleteDoc(doc(this.db, 'users', userId));
    } catch (error) {
      throw new Error(`Failed to delete user: ${error}`);
    }
  }

  // ==================== AUCTION OPERATIONS ====================

  /**
   * Create new auction item
   */
  async createAuctionItem(
    name: string,
    description: string,
    imageUrl: string,
    startingPrice: number,
    durationInMinutes: number,
    createdBy: string
  ): Promise<AuctionItem> {
    try {
      const now = Timestamp.now();
      const endTime = new Timestamp(
        now.seconds + durationInMinutes * 60,
        now.nanoseconds
      );

      const auctionData: Omit<AuctionItem, 'id'> = {
        name,
        description,
        imageUrl,
        startingPrice,
        currentPrice: startingPrice,
        highestBidderId: 'None',
        startTime: now,
        endTime,
        status: 'active',
        createdBy,
        createdAt: now,
        updatedAt: now
      };

      const docRef = await addDoc(collection(this.db, 'auctionItems'), auctionData);
      return { id: docRef.id, ...auctionData } as AuctionItem;
    } catch (error) {
      throw new Error(`Failed to create auction: ${error}`);
    }
  }

  /**
   * Get all active auction items
   */
  async getActiveAuctions(): Promise<AuctionItem[]> {
    try {
      const q = query(
        collection(this.db, 'auctionItems'),
        where('status', 'in', ['active', 'disabled']),
        orderBy('createdAt', 'desc')
      );
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AuctionItem));
    } catch (error) {
      throw new Error(`Failed to fetch auctions: ${error}`);
    }
  }

  /**
   * Get auction by ID
   */
  async getAuctionById(auctionId: string): Promise<AuctionItem | null> {
    try {
      const auctionDoc = await getDoc(doc(this.db, 'auctionItems', auctionId));
      if (auctionDoc.exists()) {
        return { id: auctionDoc.id, ...auctionDoc.data() } as AuctionItem;
      }
      return null;
    } catch (error) {
      throw new Error(`Failed to fetch auction: ${error}`);
    }
  }

  /**
   * Listen to real-time auction updates
   */
  listenToAuction(auctionId: string, callback: (auction: AuctionItem | null) => void): Unsubscribe {
    const unsubscribe = onSnapshot(
      doc(this.db, 'auctionItems', auctionId),
      (doc) => {
        if (doc.exists()) {
          callback({ id: doc.id, ...doc.data() } as AuctionItem);
        } else {
          callback(null);
        }
      },
      (error) => {
        console.error('Error listening to auction:', error);
        callback(null);
      }
    );

    this.unsubscribers.push(unsubscribe);
    return unsubscribe;
  }

  /**
   * Listen to all active auctions in real-time
   */
  listenToActiveAuctions(callback: (auctions: AuctionItem[]) => void): Unsubscribe {
    const q = query(
      collection(this.db, 'auctionItems'),
      where('status', 'in', ['active', 'disabled']),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const auctions = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AuctionItem));
        callback(auctions);
      },
      (error) => {
        console.error('Error listening to auctions:', error);
        callback([]);
      }
    );

    this.unsubscribers.push(unsubscribe);
    return unsubscribe;
  }

  /**
   * Update auction status
   */
  async updateAuctionStatus(auctionId: string, status: 'active' | 'ended' | 'disabled'): Promise<void> {
    try {
      await updateDoc(doc(this.db, 'auctionItems', auctionId), {
        status,
        updatedAt: Timestamp.now()
      });
    } catch (error) {
      throw new Error(`Failed to update auction status: ${error}`);
    }
  }

  // ==================== BIDDING OPERATIONS ====================

  /**
   * Place a bid (with atomic transaction)
   */
  async placeBid(auctionId: string, bidderId: string, bidAmount: number): Promise<Bid> {
    try {
      const auctionRef = doc(this.db, 'auctionItems', auctionId);
      let newBid: Bid | null = null;

      await runTransaction(this.db, async (transaction) => {
        const auctionDoc = await transaction.get(auctionRef);
        
        if (!auctionDoc.exists()) {
          throw new Error('Auction not found');
        }

        const auction = auctionDoc.data() as AuctionItem;

        // Validation checks
        if (auction.status !== 'active') {
          throw new Error('Auction is not active');
        }

        if (bidAmount <= auction.currentPrice) {
          throw new Error(`Bid must be higher than current price (₹${auction.currentPrice})`);
        }

        const now = Timestamp.now();
        if (now.toMillis() > auction.endTime.toMillis()) {
          throw new Error('Auction has ended');
        }

        // Update auction with new bid
        transaction.update(auctionRef, {
          currentPrice: bidAmount,
          highestBidderId: bidderId,
          updatedAt: Timestamp.now()
        });

        // Create bid record
        const bidData: Omit<Bid, 'id'> = {
          bidderId,
          bidAmount,
          timestamp: Timestamp.now(),
          status: 'accepted'
        };

        newBid = { id: 'temp', ...bidData };
      });

      if (!newBid) {
        throw new Error('Failed to place bid');
      }

      return newBid;
    } catch (error) {
      throw new Error(`Failed to place bid: ${error}`);
    }
  }

  /**
   * Get all bids for an auction
   */
  async getBidsForAuction(auctionId: string): Promise<Bid[]> {
    try {
      const q = query(
        collection(this.db, 'auctionItems', auctionId, 'bids'),
        orderBy('timestamp', 'desc')
      );
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Bid));
    } catch (error) {
      throw new Error(`Failed to fetch bids: ${error}`);
    }
  }

  /**
   * Listen to bids in real-time
   */
  listenToBids(auctionId: string, callback: (bids: Bid[]) => void): Unsubscribe {
    const q = query(
      collection(this.db, 'auctionItems', auctionId, 'bids'),
      orderBy('timestamp', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const bids = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Bid));
        callback(bids);
      },
      (error) => {
        console.error('Error listening to bids:', error);
        callback([]);
      }
    );

    this.unsubscribers.push(unsubscribe);
    return unsubscribe;
  }

  // ==================== WINNER OPERATIONS ====================

  /**
   * Get all winners
   */
  async getWinners(): Promise<Winner[]> {
    try {
      const q = query(
        collection(this.db, 'winners'),
        orderBy('createdAt', 'desc')
      );
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Winner));
    } catch (error) {
      throw new Error(`Failed to fetch winners: ${error}`);
    }
  }

  /**
   * Create winner record
   */
  async createWinner(
    auctionId: string,
    itemName: string,
    winningBid: number,
    winnerId: string,
    auctionEndTime: Timestamp
  ): Promise<Winner> {
    try {
      const winnerData: Omit<Winner, 'id'> = {
        auctionId,
        itemName,
        winningBid,
        winnerId,
        auctionEndTime,
        createdAt: Timestamp.now()
      };

      const docRef = await addDoc(collection(this.db, 'winners'), winnerData);
      return { id: docRef.id, ...winnerData } as Winner;
    } catch (error) {
      throw new Error(`Failed to create winner record: ${error}`);
    }
  }

  // ==================== CLEANUP ====================

  /**
   * Unsubscribe from all listeners
   */
  unsubscribeAll(): void {
    this.unsubscribers.forEach(unsub => unsub());
    this.unsubscribers = [];
  }
}
