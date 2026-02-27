import { Component, OnInit, OnDestroy, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FirebaseService, AuctionItem, Bid, User } from '../services/firebase.service';
import { Unsubscribe } from 'firebase/firestore';

@Component({
  selector: 'app-auction-bidding',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="auction-bidding-container">
      <div class="auction-details">
        <img [src]="currentAuction()?.imageUrl" alt="Auction Item" class="auction-image">
        
        <div class="auction-info">
          <h1>{{ currentAuction()?.name }}</h1>
          <p class="description">{{ currentAuction()?.description }}</p>
          
          <div class="price-section">
            <div class="price-row">
              <span class="label">Starting Price:</span>
              <span class="value">₹{{ currentAuction() ? currentAuction()!.startingPrice.toLocaleString('en-IN') : '0' }}</span>
            </div>
            
            <div class="price-row highlight">
              <span class="label">Current Bid:</span>
              <span class="value" [class.pulse]="justBidPlaced()">
                ₹{{ currentAuction() ? currentAuction()!.currentPrice.toLocaleString('en-IN') : '0' }}
              </span>
            </div>
            
            <div class="price-row">
              <span class="label">Highest Bidder:</span>
              <span class="value">
                {{ currentAuction()?.highestBidderId === 'None' 
                  ? 'No bids yet' 
                  : (currentAuction()?.highestBidderId === currentUserId() ? 'You' : 'Another bidder') }}
              </span>
            </div>
          </div>

          <div class="timer-section" [class.ending-soon]="timeLeftSeconds() < 300">
            <span class="label">Time Remaining:</span>
            <span class="timer" [class.critical]="timeLeftSeconds() < 60">
              {{ formatTime(timeLeftSeconds()) }}
            </span>
          </div>

          @if (currentAuction()?.status === 'active') {
            <form (submit)="placeBid($event)" class="bid-form">
              <div class="form-group">
                <label for="bid-amount">Your Bid Amount (₹)</label>
                <input
                  id="bid-amount"
                  type="number"
                  [(ngModel)]="bidAmount"
                  name="bidAmount"
                  [min]="(currentAuction()?.currentPrice || 0) + 1"
                  placeholder="Enter bid amount"
                  class="bid-input"
                  [disabled]="isPlacingBid()">
              </div>
              
              <button 
                type="submit" 
                class="bid-button"
                [disabled]="isPlacingBid() || !isUserLoggedIn()">
                {{ isPlacingBid() ? 'Placing Bid...' : 'Place Bid' }}
              </button>
              
              @if (bidError()) {
                <div class="error-message">{{ bidError() }}</div>
              }
              
              @if (bidSuccess()) {
                <div class="success-message">Bid placed successfully!</div>
              }
            </form>
          } @else if (currentAuction()?.status === 'ended') {
            <div class="auction-ended">
              <p>This auction has ended.</p>
              @if (currentAuction()?.highestBidderId === currentUserId()) {
                <p class="winner-message">🎉 Congratulations! You won this auction!</p>
              }
            </div>
          }
        </div>
      </div>

      <div class="bids-section">
        <h2>Recent Bids</h2>
        
        @if (isLoadingBids()) {
          <div class="loading">Loading bids...</div>
        } @else if (recentBids().length === 0) {
          <div class="no-bids">No bids yet. Be the first to bid!</div>
        } @else {
          <div class="bids-list">
            @for (bid of recentBids(); track bid.id; let i = $index) {
              <div class="bid-item" [class.new-bid]="i === 0 && justBidPlaced()">
                <div class="bid-header">
                  <span class="bid-amount">₹{{ bid.bidAmount.toLocaleString('en-IN') }}</span>
                  <span class="bid-status" [class.accepted]="bid.status === 'accepted'">
                    {{ bid.status }}
                  </span>
                </div>
                <div class="bid-footer">
                  <span class="bid-time">{{ formatBidTime(bid.timestamp) }}</span>
                  <span class="bid-bidder">
                    {{ bid.bidderId === currentUserId() ? 'You' : 'Bidder #' + bid.bidderId.substring(0, 7) }}
                  </span>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .auction-bidding-container {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 2rem;
      padding: 2rem;
      max-width: 1200px;
      margin: 0 auto;
    }

    .auction-details {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .auction-image {
      width: 100%;
      height: 400px;
      object-fit: cover;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    }

    .auction-info h1 {
      font-size: 2rem;
      margin: 0 0 0.5rem 0;
      color: #1e293b;
    }

    .description {
      color: #64748b;
      line-height: 1.6;
      margin-bottom: 1.5rem;
    }

    .price-section {
      background: #f8fafc;
      padding: 1.5rem;
      border-radius: 8px;
      border-left: 4px solid #3b82f6;
    }

    .price-row {
      display: flex;
      justify-content: space-between;
      padding: 0.75rem 0;
      border-bottom: 1px solid #e2e8f0;
    }

    .price-row:last-child {
      border-bottom: none;
    }

    .price-row.highlight {
      background: #eff6ff;
      padding: 1rem;
      margin: 0.5rem -1.5rem;
      padding-left: 1.5rem;
      padding-right: 1.5rem;
      font-weight: 600;
      color: #1e40af;
    }

    .price-row .label {
      color: #64748b;
      font-weight: 500;
    }

    .price-row .value {
      font-weight: 600;
      color: #1e293b;
    }

    .timer-section {
      padding: 1rem;
      background: #f0fdf4;
      border-radius: 8px;
      text-align: center;
      border: 2px solid #86efac;
    }

    .timer-section.ending-soon {
      background: #fef3c7;
      border-color: #fcd34d;
    }

    .timer-section .label {
      display: block;
      color: #64748b;
      font-size: 0.875rem;
      margin-bottom: 0.5rem;
    }

    .timer {
      display: block;
      font-size: 1.5rem;
      font-weight: 700;
      color: #16a34a;
      font-family: 'Courier New', monospace;
    }

    .timer.critical {
      color: #dc2626;
      animation: pulse 1s infinite;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.7; }
    }

    .bid-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      margin-top: 1.5rem;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .form-group label {
      font-weight: 600;
      color: #1e293b;
    }

    .bid-input {
      padding: 0.75rem;
      border: 2px solid #e2e8f0;
      border-radius: 6px;
      font-size: 1rem;
      transition: border-color 0.2s;
    }

    .bid-input:focus {
      outline: none;
      border-color: #3b82f6;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    }

    .bid-button {
      padding: 0.875rem 1.5rem;
      background: #3b82f6;
      color: white;
      border: none;
      border-radius: 6px;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s;
    }

    .bid-button:hover:not(:disabled) {
      background: #2563eb;
    }

    .bid-button:disabled {
      background: #cbd5e1;
      cursor: not-allowed;
    }

    .error-message {
      padding: 0.75rem;
      background: #fee2e2;
      color: #991b1b;
      border-radius: 6px;
      font-size: 0.875rem;
    }

    .success-message {
      padding: 0.75rem;
      background: #dcfce7;
      color: #166534;
      border-radius: 6px;
      font-size: 0.875rem;
    }

    .auction-ended {
      padding: 1.5rem;
      background: #f3f4f6;
      border-radius: 8px;
      text-align: center;
      color: #64748b;
    }

    .winner-message {
      color: #16a34a;
      font-weight: 600;
      margin-top: 0.5rem;
    }

    .bids-section {
      background: #f8fafc;
      padding: 1.5rem;
      border-radius: 8px;
      height: fit-content;
      position: sticky;
      top: 2rem;
    }

    .bids-section h2 {
      margin: 0 0 1rem 0;
      font-size: 1.25rem;
      color: #1e293b;
    }

    .loading, .no-bids {
      text-align: center;
      color: #64748b;
      padding: 2rem 0;
    }

    .bids-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      max-height: 600px;
      overflow-y: auto;
    }

    .bid-item {
      padding: 1rem;
      background: white;
      border-radius: 6px;
      border-left: 3px solid #e2e8f0;
      transition: all 0.2s;
    }

    .bid-item.new-bid {
      border-left-color: #10b981;
      background: #f0fdf4;
      animation: slideIn 0.3s ease-out;
    }

    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateX(-10px);
      }
      to {
        opacity: 1;
        transform: translateX(0);
      }
    }

    .bid-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.5rem;
    }

    .bid-amount {
      font-weight: 700;
      color: #1e293b;
      font-size: 1.125rem;
    }

    .bid-status {
      font-size: 0.75rem;
      padding: 0.25rem 0.5rem;
      background: #e2e8f0;
      color: #64748b;
      border-radius: 4px;
      text-transform: uppercase;
      font-weight: 600;
    }

    .bid-status.accepted {
      background: #dcfce7;
      color: #166534;
    }

    .bid-footer {
      display: flex;
      justify-content: space-between;
      font-size: 0.875rem;
      color: #64748b;
    }

    .bid-time {
      font-family: 'Courier New', monospace;
    }

    @media (max-width: 768px) {
      .auction-bidding-container {
        grid-template-columns: 1fr;
      }

      .bids-section {
        position: static;
      }

      .auction-image {
        height: 300px;
      }

      .auction-info h1 {
        font-size: 1.5rem;
      }
    }
  `]
})
export class AuctionBiddingComponent implements OnInit, OnDestroy {
  private firebaseService = new FirebaseService();
  
  // Signals
  currentAuction = signal<AuctionItem | null>(null);
  recentBids = signal<Bid[]>([]);
  currentUserId = signal<string>('');
  isUserLoggedIn = signal<boolean>(false);
  isPlacingBid = signal<boolean>(false);
  isLoadingBids = signal<boolean>(true);
  bidAmount = signal<number>(0);
  bidError = signal<string>('');
  bidSuccess = signal<boolean>(false);
  justBidPlaced = signal<boolean>(false);
  timeLeftSeconds = signal<number>(0);

  // Unsubscribers
  private auctionUnsubscriber: Unsubscribe | null = null;
  private bidsUnsubscriber: Unsubscribe | null = null;
  private timerInterval: any = null;

  constructor() {
    // Auto-clear success message after 3 seconds
    effect(() => {
      if (this.bidSuccess()) {
        setTimeout(() => this.bidSuccess.set(false), 3000);
      }
    });

    // Auto-clear just bid placed flag after 2 seconds
    effect(() => {
      if (this.justBidPlaced()) {
        setTimeout(() => this.justBidPlaced.set(false), 2000);
      }
    });
  }

  ngOnInit(): void {
    this.setupAuthListener();
    this.loadAuctionData();
  }

  ngOnDestroy(): void {
    this.cleanup();
  }

  /**
   * Setup authentication listener
   */
  private setupAuthListener(): void {
    this.firebaseService.onAuthStateChanged((user) => {
      if (user) {
        this.currentUserId.set(user.uid);
        this.isUserLoggedIn.set(true);
      } else {
        this.currentUserId.set('');
        this.isUserLoggedIn.set(false);
      }
    });
  }

  /**
   * Load auction data and setup real-time listeners
   */
  private loadAuctionData(): void {
    // Get auction ID from route params (you'd need to inject ActivatedRoute)
    const auctionId = 'sample-auction-id'; // Replace with actual ID from route

    // Listen to auction updates
    this.auctionUnsubscriber = this.firebaseService.listenToAuction(
      auctionId,
      (auction) => {
        this.currentAuction.set(auction);
        if (auction) {
          this.updateTimeLeft(auction);
          this.loadBids(auctionId);
        }
      }
    );
  }

  /**
   * Load bids for current auction
   */
  private loadBids(auctionId: string): void {
    this.isLoadingBids.set(true);
    this.bidsUnsubscriber = this.firebaseService.listenToBids(
      auctionId,
      (bids) => {
        this.recentBids.set(bids);
        this.isLoadingBids.set(false);
      }
    );
  }

  /**
   * Place a bid
   */
  async placeBid(event: Event): Promise<void> {
    event.preventDefault();
    
    if (!this.isUserLoggedIn()) {
      this.bidError.set('Please log in to place a bid');
      return;
    }

    if (!this.currentAuction()) {
      this.bidError.set('Auction not found');
      return;
    }

    const bidAmount = this.bidAmount();
    const currentPrice = this.currentAuction()!.currentPrice;

    if (bidAmount <= currentPrice) {
      this.bidError.set(`Bid must be higher than ₹${currentPrice.toLocaleString('en-IN')}`);
      return;
    }

    this.isPlacingBid.set(true);
    this.bidError.set('');

    try {
      await this.firebaseService.placeBid(
        this.currentAuction()!.id,
        this.currentUserId(),
        bidAmount
      );

      this.bidSuccess.set(true);
      this.justBidPlaced.set(true);
      this.bidAmount.set(0);
    } catch (error: any) {
      this.bidError.set(error.message || 'Failed to place bid');
    } finally {
      this.isPlacingBid.set(false);
    }
  }

  /**
   * Update time left for auction
   */
  private updateTimeLeft(auction: AuctionItem): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }

    const updateTimer = () => {
      const now = new Date().getTime();
      const endTime = auction.endTime.toMillis();
      const diff = Math.max(0, endTime - now);
      this.timeLeftSeconds.set(Math.floor(diff / 1000));
    };

    updateTimer();
    this.timerInterval = setInterval(updateTimer, 1000);
  }

  /**
   * Format time in HH:MM:SS
   */
  formatTime(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  /**
   * Format bid timestamp
   */
  formatBidTime(timestamp: any): string {
    const date = new Date(timestamp.toMillis());
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  }

  /**
   * Cleanup
   */
  private cleanup(): void {
    if (this.auctionUnsubscriber) {
      this.auctionUnsubscriber();
    }
    if (this.bidsUnsubscriber) {
      this.bidsUnsubscriber();
    }
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
    this.firebaseService.unsubscribeAll();
  }
}
