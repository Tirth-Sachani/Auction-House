import { HttpClient, HttpClientModule, HttpHeaders } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Component, OnInit, OnDestroy, signal, computed, ChangeDetectionStrategy, PLATFORM_ID, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

// --- Interfaces ---
interface AuctionItem {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  startingPrice: number;
  currentPrice: number;
  highestBidder: string;
  endTime: Date;
  timeLeft: string;
  status: 'active' | 'ended' | 'disabled';
  totalSecondsLeft: number;
  justBid?: boolean;
}

interface User {
  _id: string;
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
}

type View = 'home' | 'userSignup' | 'userLogin' | 'adminLogin' | 'adminPanel' | 'aboutUs' | 'userSettings';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule],
  template: `
    <div class="main-container">
      <nav class="navbar">
        <div class="nav-content-wrapper">
          <div class="nav-left">
            <div class="nav-brand" (click)="setView('home')" style="cursor: pointer;">
              <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="nav-logo"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"></path></svg>
              <span>Auction House</span>
            </div>
            <ul class="nav-links desktop-links">
              <li><a class="nav-link" [class.active]="currentView() === 'home'" (click)="setView('home', $event)">Live Auctions</a></li>
              <li><a class="nav-link" [class.active]="currentView() === 'aboutUs'" (click)="setView('aboutUs', $event)">About Us</a></li>
              @if (!isUserLoggedIn()) {
                <li><a class="nav-link" (click)="setView('userLogin', $event)">Login</a></li>
                <li><a class="nav-link" (click)="setView('userSignup', $event)">Sign Up</a></li>
              }
              @if (isUserLoggedIn()) {
                <li><a class="nav-link" [class.active]="currentView() === 'userSettings'" (click)="setView('userSettings', $event)">User Settings</a></li>
              }
            </ul>
          </div>
          <div class="nav-right">
             <div class="search-bar desktop-search">
                <input type="text" placeholder="Search for items..." 
                       [(ngModel)]="searchTerm" 
                       (keyup.enter)="handleSearch()">
             </div>
             @if(isAdminLoggedIn()) {
                <button class="login-button admin-panel-button" (click)="setView('adminPanel')">Admin Panel</button>
                <button class="login-button logout-button" (click)="logout()">Logout</button>
             } @else if (isUserLoggedIn()) {
                <button class="login-button logout-button" (click)="logout()">Logout</button>
             } @else {
                <button class="login-button" (click)="setView('adminLogin')">Admin Login</button>
             }
             <button class="hamburger-menu" (click)="toggleMobileMenu()">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
             </button>
          </div>
        </div>
      </nav>

      <div class="sidebar-overlay" [class.open]="isMobileMenuOpen()" (click)="toggleMobileMenu()"></div>
      <aside class="sidebar" [class.open]="isMobileMenuOpen()">
          <div class="sidebar-header">
              <span class="sidebar-title">Menu</span>
              <button class="close-button" (click)="toggleMobileMenu()">&times;</button>
          </div>
          <div class="search-bar mobile-search">
             <input type="text" placeholder="Search for items..."
                    [(ngModel)]="searchTerm" 
                    (keyup.enter)="handleSearch()">
          </div>
          <ul class="sidebar-links">
            <li><a class="sidebar-link active" (click)="setViewAndCloseMenu('home', $event)">Live Auctions</a></li>
            <li><a class="sidebar-link" (click)="setViewAndCloseMenu('aboutUs', $event)">About Us</a></li>
            @if (!isUserLoggedIn()) {
              <li><a class="sidebar-link" (click)="setViewAndCloseMenu('userLogin', $event)">Login</a></li>
              <li><a class="sidebar-link" (click)="setViewAndCloseMenu('userSignup', $event)">Sign Up</a></li>
            }
            @if (isUserLoggedIn()) {
              <li><a class="sidebar-link" (click)="setViewAndCloseMenu('userSettings', $event)">User Settings</a></li>
              <li><a class="sidebar-link" (click)="logout(); closeMenu($event)">Logout</a></li>
            }
            <li><a class="sidebar-link" (click)="closeMenu($event)">How it Works</a></li>
          </ul>
      </aside>

      <main class="content-wrapper">
        @switch (currentView()) {
          @case ('home') {
            <header class="app-header view-transition">
              <h1 class="main-title gradient-text">Live Auction House</h1>
              <p class="subtitle">Place your bids on unique items.</p>
              @if (userId()) {
                <div class="user-id-display">
                    <span class="user-id-label">Your Bidder ID:</span>
                    <span class="user-id-value" [title]="userId()">{{ userId().substring(0, 7) }}</span>
                </div>
              }
            </header>

            @if (isLoading()) {
              <div class="items-grid view-transition">
                @for(item of [1,2,3]; track item) {
                  <div class="skeleton-card">
                    <div class="skeleton-image shimmer"></div>
                    <div class="skeleton-content">
                      <div class="skeleton-line shimmer"></div>
                      <div class="skeleton-line short shimmer"></div>
                      <div class="skeleton-line shorter shimmer"></div>
                    </div>
                  </div>
                }
              </div>
            } @else if (error()) {
              <p class="error-box view-transition">{{ error() }}</p>
            }

            @if (!isLoading() && visibleAuctionItems().length > 0) {
              <div class="items-grid view-transition">
                @for (item of visibleAuctionItems(); track item.id; let i = $index) {
                  <div class="auction-card card-animated" [style.animation-delay]="i * 100 + 'ms'">
                    <img [src]="item.imageUrl" alt="{{ item.name }}" class="card-image">
                    <div class="card-content">
                      <h2 class="card-title">{{ item.name }}</h2>
                      <p class="card-description">{{ item.description }}</p>
                      <div class="bidding-info">
                         <div class="info-row">
                          <span class="info-label-current">Current Bid</span>
                          <span class="info-value-price" [class.highlight]="item.justBid">₹{{ item.currentPrice.toLocaleString('en-IN') }}</span>
                        </div>
                        <div class="info-row">
                          <span class="info-label">Highest Bidder</span>
                          <span class="info-value" [title]="item.highestBidder">
                            {{ item.highestBidder === 'None' ? 'None' : (item.highestBidder === userId() ? 'You' : item.highestBidder.substring(0, 7) + '...') }}
                          </span>
                        </div>
                        <div class="info-row timer"
                             [class.ended]="item.status === 'ended'"
                             [class.active]="item.status === 'active'"
                             [class.suspended]="item.status === 'disabled'"
                             [class.timer-pulse]="item.totalSecondsLeft < 30 && item.status === 'active'">
                           <span class="info-label">
                             @if(item.status === 'disabled') { Status } 
                             @else if(item.status === 'active') { Time Left } 
                             @else { Auction Ended }
                           </span>
                           <span class="info-value-timer">
                             @if(item.status === 'disabled') { PAUSED } 
                             @else { {{ item.timeLeft }} }
                           </span>
                        </div>
                      </div>
                      @if (item.status === 'active') {
                        <form (submit)="placeBid($event, item.id, item.currentPrice)" class="bid-form">
                            <input
                              type="number"
                              [name]="'bidAmount-' + item.id"
                              [(ngModel)]="bidAmounts[item.id]"
                              class="bid-input"
                              placeholder="Your bid amount"
                              [min]="item.currentPrice + 1">
                            <button type="submit" class="bid-button">Bid</button>
                        </form>
                      } @else if (item.status === 'disabled') {
                          <div class="winner-box" style="background-color: var(--orange-900); color: var(--orange-300);">
                            Auction Temporarily Disabled
                          </div>
                      } @else {
                          <div class="winner-box">
                            Winner: {{ item.highestBidder === 'None' ? 'No Bids' : (item.highestBidder === userId() ? 'Congratulations, You!' : item.highestBidder.substring(0, 7) + '...') }}
                          </div>
                      }
                    </div>
                  </div>
                }
              </div>
            } @else if (!isLoading() && !error()) {
                <div class="no-items-message view-transition">
                  <p>No active auctions matching your search.</p>
                </div>
            }
          }
          @case ('userSignup') {
            <div class="login-container">
              <form class="login-form view-transition" (submit)="handleUserSignup($event)">
                <h2 class="login-title">Create an Account</h2>
                <p class="login-subtitle">Sign up to start bidding on exclusive items.</p>
                <div class="form-group">
                  <label for="user-name">Full Name</label>
                  <input id="user-name" type="text" placeholder="Tirth Patel" required [(ngModel)]="signupData.name" name="signupName">
                </div>
                <div class="form-group">
                  <label for="user-email">Email Address</label>
                  <input id="user-email" type="email" placeholder="you@example.com" required [(ngModel)]="signupData.email" name="signupEmail">
                </div>
                <div class="form-group">
                  <label for="user-password">Password</label>
                  <input id="user-password" type="password" placeholder="••••••••" required [(ngModel)]="signupData.password" name="signupPassword">
                </div>
                <div class="form-group">
                  <label for="user-confirm-password">Confirm Password</label>
                  <input id="user-confirm-password" type="password" placeholder="••••••••" required [(ngModel)]="signupData.confirmPassword" name="signupConfirmPassword">
                </div>
                <button type="submit" class="login-form-button">Create Account</button>
              </form>
            </div>
          }
          @case ('userLogin') {
            <div class="login-container">
              <form class="login-form view-transition" (submit)="handleUserLogin($event)">
                <h2 class="login-title">User Login</h2>
                <p class="login-subtitle">Welcome back! Please enter your credentials.</p>
                @if (userLoginError()) {
                  <p class="error-box small">{{ userLoginError() }}</p>
                }
                <div class="form-group">
                  <label for="user-login-email">Email Address</label>
                  <input id="user-login-email" type="email" placeholder="you@example.com" required [(ngModel)]="userCredentials.email" name="userLoginEmail">
                </div>
                <div class="form-group">
                  <label for="user-login-password">Password</label>
                  <input id="user-login-password" type="password" placeholder="••••••••" required [(ngModel)]="userCredentials.password" name="userLoginPassword">
                </div>
                <button type="submit" class="login-form-button">Login</button>
              </form>
            </div>
          }
          @case ('adminLogin') {
            <div class="login-container">
              <form class="login-form view-transition" (submit)="handleAdminLogin($event)">
                <h2 class="login-title">Admin Login</h2>
                <p class="login-subtitle">Enter credentials to access the admin panel.</p>
                 @if (adminLoginError()) {
                    <p class="error-box small">{{ adminLoginError() }}</p>
                 }
                <div class="form-group">
                  <label for="admin-email">Email Address</label>
                  <input id="admin-email" type="email" [(ngModel)]="adminCredentials.email" name="adminEmail" required>
                </div>
                <div class="form-group">
                  <label for="admin-password">Password</label>
                  <input id="admin-password" type="password" [(ngModel)]="adminCredentials.password" name="adminPassword" required>
                </div>
                <button type="submit" class="login-form-button">Login to Admin Panel</button>
              </form>
            </div>
          }
          @case ('adminPanel') {
            <div class="admin-panel view-transition">
              <h1 class="main-title gradient-text">Admin Panel</h1>
              <p class="subtitle">Manage auction items and users.</p>
              
              <div class="admin-section">
                <h2 class="admin-section-title">Create New Admin</h2>
                <form class="add-item-form" (submit)="handleCreateAdmin($event)">
                   <div class="form-grid">
                      <div class="form-group">
                        <label for="adminName">Full Name</label>
                        <input id="adminName" type="text" [(ngModel)]="newAdmin.name" name="adminName" required>
                      </div>
                      <div class="form-group">
                        <label for="adminEmail">Email Address</label>
                        <input id="adminEmail" type="email" [(ngModel)]="newAdmin.email" name="adminEmail" required>
                      </div>
                      <div class="form-group full-width">
                        <label for="adminPassword">Password</label>
                        <input id="adminPassword" type="password" [(ngModel)]="newAdmin.password" name="adminPassword" required placeholder="Set a strong password">
                      </div>
                   </div>
                   <button type="submit" class="login-form-button">Create Admin</button>
                </form>
              </div>

              <div class="admin-section">
                <h2 class="admin-section-title">Add New Auction Item</h2>
                <form class="add-item-form" (submit)="handleAddItem($event)">
                   <div class="form-grid">
                      <div class="form-group">
                        <label for="itemName">Item Name</label>
                        <input id="itemName" type="text" [(ngModel)]="newItem.name" name="itemName" required>
                      </div>
                      <div class="form-group">
                        <label for="startingPrice">Starting Price (₹)</label>
                        <input id="startingPrice" type="number" [(ngModel)]="newItem.startingPrice" name="startingPrice" required>
                      </div>
                      <div class="form-group full-width">
                        <label for="description">Description</label>
                        <textarea id="description" [(ngModel)]="newItem.description" name="description" rows="3" required></textarea>
                      </div>
                       <div class="form-group">
                        <label for="imageUrl">Image URL</label>
                        <input id="imageUrl" type="text" [(ngModel)]="newItem.imageUrl" name="imageUrl" required>
                      </div>
                       <div class="form-group">
                        <label for="duration">Auction Duration (minutes)</label>
                        <input id="duration" type="number" [(ngModel)]="newItem.durationInMinutes" name="duration" required>
                      </div>
                   </div>
                   <button type="submit" class="login-form-button">Add Item</button>
                </form>
              </div>

              <div class="admin-section">
                <h2 class="admin-section-title">Current Items</h2>
                <div class="table-wrapper">
                  <table class="admin-table">
                    <thead>
                      <tr>
                          <th>Name</th>
                          <th>Current Price</th>
                          <th>Highest Bidder</th>
                          <th>Status</th>
                          <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for(item of visibleAuctionItems(); track item.id){
                        <tr>
                          <td>{{item.name}}</td>
                          <td>₹{{item.currentPrice.toLocaleString('en-IN')}}</td>
                          <td>{{item.highestBidder}}</td>
                          <td>
                              <span class="status-badge" 
                                    [class.active]="item.status === 'active'" 
                                    [class.ended]="item.status === 'ended'"
                                    [class.suspended]="item.status === 'disabled'">
                                  {{item.status}}
                              </span>
                          </td>
                          <td class="actions-cell">
                            @if (item.status === 'active') {
                                <button class="action-button suspend" (click)="toggleItemStatus(item.id, 'disabled')">Disable</button>
                            } @else if (item.status === 'disabled') {
                                <button class="action-button activate" (click)="toggleItemStatus(item.id, 'active')">Activate</button>
                            } @else {
                                <span style="color: var(--slate-500); font-size: 0.8rem;">Ended</span>
                            }
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>

              <div class="admin-section">
                <h2 class="admin-section-title">Create New User</h2>
                <form class="add-item-form" (submit)="handleCreateUser($event)">
                   <div class="form-grid">
                      <div class="form-group">
                        <label for="userName">Full Name</label>
                        <input id="userName" type="text" [(ngModel)]="newUser.name" name="userName" required>
                      </div>
                      <div class="form-group">
                        <label for="userEmail">Email Address</label>
                        <input id="userEmail" type="email" [(ngModel)]="newUser.email" name="userEmail" required>
                      </div>
                      <div class="form-group full-width">
                        <label for="userPassword">Password</label>
                        <input id="userPassword" type="password" [(ngModel)]="newUser.password" name="userPassword" required placeholder="Set a temporary password">
                      </div>
                   </div>
                   <button type="submit" class="login-form-button">Create User</button>
                </form>
              </div>

              <div class="admin-section">
                <h2 class="admin-section-title">User Management</h2>
                <div class="table-wrapper">
                  <table class="admin-table">
                    <thead>
                      <tr><th>User ID</th><th>Name</th><th>Email</th><th>Status</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      @for(user of users(); track user._id){
                        <tr>
                          @if (editingUserId() === user._id) {
                            <td>{{ user._id }}</td>
                            <td><input type="text" [(ngModel)]="editingUserData.name" class="bid-input" /></td>
                            <td><input type="email" [(ngModel)]="editingUserData.email" class="bid-input" /></td>
                            <td><span class="status-badge" [class.suspended]="user.status === 'suspended'" [class.active]="user.status === 'active'">{{ user.status }}</span></td>
                            <td class="actions-cell">
                                <button class="action-button activate" (click)="saveUserUpdate(user._id)">Save</button>
                                <button class="action-button" (click)="cancelEdit()">Cancel</button>
                            </td>
                          } @else {
                            <td class="user-id-cell">{{user._id}}</td>
                            <td>{{user.name}}</td>
                            <td>{{user.email}}</td>
                            <td><span class="status-badge" [class.suspended]="user.status === 'suspended'" [class.active]="user.status === 'active'">{{user.status}}</span></td>
                            <td class="actions-cell">
                                <button class="action-button suspend" (click)="editUser(user)">Update</button>
                                <button class="action-button delete" (click)="deleteUser(user._id)">Delete</button>
                            </td>
                          }
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          }
          @case ('aboutUs') {
            <div class="about-us-container view-transition">
              <header class="app-header">
                <h1 class="main-title gradient-text">About Auction House</h1>
                <p class="subtitle">Your trusted partner in online auctions since 2025.</p>
              </header>
              
              <div class="about-section">
                <h2 class="about-section-title">Our Story</h2>
                <p>Founded in the vibrant city of Surat, Gujarat, Auction House was born from a passion for connecting discerning collectors with rare and unique items. We believe that every object has a story, and our mission is to provide a modern, secure, and exciting platform for those stories to continue. By blending cutting-edge technology with a deep respect for craftsmanship and history, we've created a premier destination for both seasoned collectors and curious newcomers.</p>
              </div>

              <div class="about-section">
                <h2 class="about-section-title">Why Choose Us?</h2>
                <div class="why-choose-us-grid">
                  <div class="feature-card">
                    <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
                    <h3>Expert Curation</h3>
                    <p>Every item is carefully vetted by our specialists to ensure authenticity and quality.</p>
                  </div>
                  <div class="feature-card">
                    <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
                    <h3>Secure Platform</h3>
                    <p>Bid with confidence using our encrypted, secure payment and bidding system.</p>
                  </div>
                  <div class="feature-card">
                    <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="4"></circle><line x1="22" y1="12" x2="18" y2="12"></line><line x1="6" y1="12" x2="2" y2="12"></line><line x1="12" y1="6" x2="12" y2="2"></line><line x1="12" y1="22" x2="12" y2="18"></line></svg>
                    <h3>Global Community</h3>
                    <p>Connect with a worldwide community of buyers and sellers from your home.</p>
                  </div>
                </div>
              </div>

              <div class="about-section">
                <h2 class="about-section-title">Our Team</h2>
                <div class="team-grid">
                  <div class="team-member-card">
                    <img src="https://placehold.co/150x150/334155/E2E8F0?text=TS" alt="Tirth Sachani" class="team-member-avatar">
                    <h3>Tirth Sachani</h3>
                    <p class="team-member-role">Group Leader</p>
                    <p class="team-member-bio">Leading the project with a strong vision, coordinating the team, and ensuring successful delivery of the platform.</p>
                    <div class="team-member-socials">
                      <a href="#" aria-label="LinkedIn"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg></a>
                      <a href="#" aria-label="Twitter"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M24 4.557c-.883.392-1.832.656-2.828.775 1.017-.609 1.798-1.574 2.165-2.724-.951.564-2.005.974-3.127 1.195-.897-.957-2.178-1.555-3.594-1.555-3.179 0-5.515 2.966-4.797 6.045-4.091-.205-7.719-2.165-10.148-5.144-1.29 2.213-.669 5.108 1.523 6.574-.806-.026-1.566-.247-2.229-.616-.054 2.281 1.581 4.415 3.949 4.89-.693.188-1.452.232-2.224.084.626 1.956 2.444 3.379 4.6 3.419-2.07 1.623-4.678 2.348-7.29 2.04 2.179 1.397 4.768 2.212 7.548 2.212 9.142 0 14.307-7.721 13.995-14.646.962-.695 1.797-1.562 2.457-2.549z"/></svg></a>
                    </div>
                  </div>
                  <div class="team-member-card">
                    <img src="https://placehold.co/150x150/334155/E2E8F0?text=HC" alt="Harsh Chotaliya" class="team-member-avatar">
                    <h3>Harsh Chotaliya</h3>
                    <p class="team-member-role">Backend Developer</p>
                    <p class="team-member-bio">Expert in server-side logic and database management, ensuring the application runs securely and efficiently.</p>
                     <div class="team-member-socials">
                      <a href="#" aria-label="LinkedIn"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg></a>
                    </div>
                  </div>
                  <div class="team-member-card">
                    <img src="https://placehold.co/150x150/334155/E2E8F0?text=NS" alt="Navin Shankheshvariya" class="team-member-avatar">
                    <h3>Navin Shankheshvariya</h3>
                    <p class="team-member-role">Frontend Developer</p>
                    <p class="team-member-bio">Focused on crafting beautiful, responsive user interfaces to provide the best possible user experience.</p>
                     <div class="team-member-socials">
                      <a href="#" aria-label="LinkedIn"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg></a>
                      <a href="#" aria-label="Twitter"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M24 4.557c-.883.392-1.832.656-2.828.775 1.017-.609 1.798-1.574 2.165-2.724-.951.564-2.005.974-3.127 1.195-.897-.957-2.178-1.555-3.594-1.555-3.179 0-5.515 2.966-4.797 6.045-4.091-.205-7.719-2.165-10.148-5.144-1.29 2.213-.669 5.108 1.523 6.574-.806-.026-1.566-.247-2.229-.616-.054 2.281 1.581 4.415 3.949 4.89-.693.188-1.452.232-2.224.084.626 1.956 2.444 3.379 4.6 3.419-2.07 1.623-4.678 2.348-7.29 2.04 2.179 1.397 4.768 2.212 7.548 2.212 9.142 0 14.307-7.721 13.995-14.646.962-.695 1.797-1.562 2.457-2.549z"/></svg></a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            }
          @case ('userSettings') {
            @if(currentUser()){
              <div class="settings-container view-transition">
                <h1 class="main-title gradient-text">User Settings</h1>
                <p class="subtitle">Manage your account details and preferences.</p>

                <div class="settings-layout">
                  <div class="settings-sidebar">
                    <ul class="settings-menu">
                      <li>
                        <a (click)="activeSettingsTab.set('profile')" [class.active]="activeSettingsTab() === 'profile'">
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                          <span>Profile</span>
                        </a>
                      </li>
                      <li>
                        <a (click)="activeSettingsTab.set('security')" [class.active]="activeSettingsTab() === 'security'">
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                          <span>Security</span>
                        </a>
                      </li>
                      <li>
                        <a (click)="activeSettingsTab.set('notifications')" [class.active]="activeSettingsTab() === 'notifications'">
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
                          <span>Notifications</span>
                        </a>
                      </li>
                    </ul>
                  </div>

                  <div class="settings-content">
                    @switch (activeSettingsTab()) {
                      @case ('profile') {
                        <div class="settings-card view-transition">
                           <form (submit)="handleUpdateProfile($event)">
                              <h2 class="settings-title">Public Profile</h2>
                              <div class="profile-picture-section">
                                  <img [src]="userProfileData.profilePictureUrl" alt="Profile Picture" class="profile-avatar">
                                  <div class="profile-picture-actions">
                                    <input type="file" id="profile-upload" hidden (change)="handleProfilePictureChange($event)">
                                    <label for="profile-upload" class="upload-button">Upload New Picture</label>
                                    <p>JPG, GIF or PNG. 1MB max.</p>
                                  </div>
                              </div>

                              <div class="form-group">
                                  <label for="fullName">Full Name</label>
                                  <input id="fullName" type="text" name="fullName" [(ngModel)]="userProfileData.name" class="bid-input">
                              </div>
                              <div class="form-group">
                                  <label for="email">Email</label>
                                  <input id="email" type="email" [value]="currentUser()?.email" class="bid-input" disabled>
                              </div>
                              <div class="form-group">
                                  <label for="bio">Your Bio</label>
                                  <textarea id="bio" rows="3" class="bid-input" name="bio" [(ngModel)]="userProfileData.bio" placeholder="Tell us a little about yourself..."></textarea>
                              </div>
                              <button type="submit" class="login-form-button">Update Profile</button>
                           </form>
                        </div>
                      }
                      @case ('security') {
                        <div class="settings-card view-transition">
                          <h2 class="settings-title">Change Password</h2>
                          <form (submit)="handleChangePassword($event)">
                            <div class="form-group">
                                <label for="currentPassword">Current Password</label>
                                <input id="currentPassword" type="password" class="bid-input" name="currentPassword" [(ngModel)]="changePasswordData.currentPassword" required>
                            </div>
                            <div class="form-group">
                                <label for="newPassword">New Password</label>
                                <input id="newPassword" type="password" class="bid-input" name="newPassword" [(ngModel)]="changePasswordData.newPassword" required>
                            </div>
                            <div class="form-group">
                                <label for="confirmPassword">Confirm New Password</label>
                                <input id="confirmPassword" type="password" class="bid-input" name="confirmPassword" [(ngModel)]="changePasswordData.confirmPassword" required>
                            </div>
                            <button type="submit" class="login-form-button">Save Password</button>
                          </form>
                        </div>
                      }
                      @case ('notifications') {
                        <div class="settings-card view-transition">
                            <h2 class="settings-title">Email Notifications</h2>
                            <p class="subtitle" style="text-align: left; margin-bottom: 1.5rem;">Choose what you want to be notified about.</p>
                            
                            <form>
                                <div class="notification-toggle">
                                    <label for="outbid">When I'm outbid</label>
                                    <input type="checkbox" id="outbid" name="outbid" [(ngModel)]="notificationPrefsData.outbid">
                                </div>
                                <div class="notification-toggle">
                                    <label for="ending-soon">Auctions I've bid on are ending soon</label>
                                    <input type="checkbox" id="ending-soon" name="endingSoon" [(ngModel)]="notificationPrefsData.endingSoon">
                                </div>
                                <div class="notification-toggle">
                                    <label for="newsletter">Promotions and newsletter</label>
                                    <input type="checkbox" id="newsletter" name="newsletter" [(ngModel)]="notificationPrefsData.newsletter">
                                </div>

                                <button type="button" (click)="handleUpdateNotifications()" class="login-form-button" style="margin-top: 1.5rem;">Save Preferences</button>
                            </form>
                        </div>
                      }
                    }
                  </div>
                </div>
              </div>
            } @else {
              <p>Loading user settings...</p>
            }
          }
        }
      </main>
      
      <footer class="footer">
        <div class="footer-content">
            <div class="footer-grid">
                <div class="footer-column about">
                    <h4 class="footer-title">Auction House</h4>
                    <p>The best place to find unique and valuable items. Your trusted partner in online auctions.</p>
                     <div class="social-links">
                        <a href="#" class="social-link"><svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M12 0C8.74 0 8.333.015 7.053.072 5.775.129 4.905.333 4.14.63c-.789.306-1.459.717-2.123 1.382S.936 3.35.63 4.14C.333 4.905.129 5.775.072 7.053.012 8.333 0 8.74 0 12s.015 3.667.072 4.947c.057 1.277.261 2.148.558 2.913.306.788.717 1.459 1.382 2.123s1.335.936 2.123 1.382c.765.297 1.636.502 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.057 2.148-.261 2.913-.558.788-.306 1.459-.717 2.123-1.382s.936-1.335 1.382-2.123c.297-.765.502-1.636.558-2.913.06-1.28.072-1.687.072-4.947s-.015-3.667-.072-4.947c-.057-1.277-.261-2.148-.558-2.913-.306-.788-.717-1.459-1.382-2.123S20.65.936 19.86.63c-.765-.297-1.636.502-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.056 1.17-.249 1.805-.413 2.227.217.562.477.96.896-1.382.42-.419.819.679 1.381-.896.422-.164 1.057.36 2.227-.413 1.266-.057 1.646-.07 4.85-.07zm0 9.24a3.6 3.6 0 100 7.2 3.6 3.6 0 000-7.2zm0 9.36c-3.172 0-5.76-2.588-5.76-5.76s2.588-5.76 5.76-5.76 5.76 2.588 5.76 5.76-2.588 5.76-5.76 5.76zm6.36-11.28c0 .813-.661 1.473-1.473 1.473S15.414 8.73 15.414 7.917s.661-1.473 1.473-1.473c.812 0 1.473.66 1.473 1.473z"></path></svg></a>
                        <a href="#" class="social-link"><svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M23.954 4.569c-.885.389-1.83.654-2.825.775 1.014-.611 1.794-1.574 2.163-2.723-.951.555-2.005.959-3.127 1.184-.896-.959-2.173-1.559-3.591-1.559-2.717 0-4.92 2.203-4.92 4.917 0 .39.045.765.127 1.124C7.691 8.094 4.066 6.13 1.64 3.161c-.427.722-.666 1.561-.666 2.475 0 1.71.87 3.213 2.188 4.096-.807-.026-1.566-.248-2.228-.616v.061c0 2.385 1.693 4.374 3.946 4.827-.413.111-.849.171-1.296.171-.314 0-.615-.03-.916-.086.631 1.953 2.445 3.377 4.604 3.417-1.68 1.319-3.809 2.105-6.102 2.105-.39 0-.779-.023-1.17-.067 2.189 1.394 4.768 2.209 7.557 2.209 9.054 0 14.01-7.496 14.01-13.986 0-.21 0-.42-.015-.63.961-.689 1.799-1.56 2.46-2.548l-.047-.02z"></path></svg></a>
                    </div>
                </div>
                <div class="footer-column">
                    <h4 class="footer-title">Quick Links</h4>
                    <ul class="footer-links">
                        <li><a href="#">How It Works</a></li>
                        <li><a href="#">Pricing</a></li>
                        <li><a href="#">FAQs</a></li>
                        <li><a href="#">Support</a></li>
                    </ul>
                </div>
                <div class="footer-column">
                    <h4 class="footer-title">Contact Us</h4>
                    <ul class="footer-links">
                        <li><a href="#">info@auctionhouse.com</a></li>
                        <li><a href="#">+91 12345 67890</a></li>
                        <li><a href="#">Surat, Gujarat, India</a></li>
                    </ul>
                </div>
                <div class="footer-column newsletter">
                    <h4 class="footer-title">Newsletter</h4>
                    <p>Get updates on the latest items and best deals.</p>
                    <form class="newsletter-form" (submit)="handleNewsletterSubmit($event)">
                        <input type="email" placeholder="Enter your email" class="newsletter-input" 
                               [(ngModel)]="newsletterEmail" name="newsletterEmail" required>
                        <button type="submit" class="newsletter-button">Subscribe</button>
                    </form>
                </div>
            </div>
            <div class="footer-bottom">
                <p>&copy; 2025 Auction House. All rights reserved by Tirth.</p>
            </div>
        </div>
      </footer>
    </div>
  `,
  styles: [`
    :host {
      --slate-900: #0f172a; --slate-800: #1e293b; --slate-700: #334155; --slate-600: #475569;
      --slate-500: #64748b; --slate-400: #94a3b8; --cyan-300: #67e8f9; --cyan-400: #22d3ee;
      --cyan-500: #06b6d4; --white: #ffffff; --green-300: #86efac; --green-900: #14532d;
      --red-300: #fca5a5; --red-900: #7f1d1d; --orange-300: #fdba74; --orange-900: #7c2d12;
      display: block; 
      min-height: 100vh;
      background-color: var(--slate-900); /* Ensure background is dark everywhere */
    }
    
    /* --- ANIMATION KEYFRAMES --- */
    @keyframes fadeSlideUp {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes pulse-glow {
      0% { box-shadow: 0 0 0 0 rgba(34, 211, 238, 0.4); }
      70% { box-shadow: 0 0 0 10px rgba(34, 211, 238, 0); }
      100% { box-shadow: 0 0 0 0 rgba(34, 211, 238, 0); }
    }
    @keyframes float {
      0% { transform: translateY(0px); }
      50% { transform: translateY(-5px); }
      100% { transform: translateY(0px); }
    }
    @keyframes shimmer {
      0% { background-position: -1000px 0; }
      100% { background-position: 1000px 0; }
    }

    /* --- GLOBAL LAYOUT & UTILS --- */
    .main-container { background-color: var(--slate-900); font-family: 'Segoe UI', sans-serif; color: var(--white); display: flex; flex-direction: column; flex-grow: 1; }
    .content-wrapper { max-width: 1280px; margin: 0 auto; width: 100%; padding: 1rem; flex-grow: 1; }
    @media (min-width: 640px) { .content-wrapper { padding: 1.5rem; } }
    @media (min-width: 1024px) { .content-wrapper { padding: 2rem; } }
    
    /* --- CUSTOM SCROLLBAR (Dark Theme for All Browsers) --- */
    ::-webkit-scrollbar { width: 10px; }
    ::-webkit-scrollbar-track { background: var(--slate-900); }
    ::-webkit-scrollbar-thumb { background: var(--slate-700); border-radius: 5px; }
    ::-webkit-scrollbar-thumb:hover { background: var(--slate-600); }
    /* Firefox Support */
    * { scrollbar-color: var(--slate-700) var(--slate-900); scrollbar-width: thin; }

    .view-transition { animation: fadeSlideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }

    /* --- NAVBAR --- */
    .navbar { 
        background-color: rgba(15, 23, 42, 0.85); 
        backdrop-filter: blur(12px); 
        /* REMOVED: border-bottom: 1px solid rgba(51, 65, 85, 0.5); */
        position: sticky; top: 0; z-index: 50; width: 100%; 
        transition: all 0.3s ease;
    }
    .nav-content-wrapper { max-width: 1280px; margin: 0 auto; padding: 0.75rem 1rem; display: flex; justify-content: space-between; align-items: center; }
    .nav-left, .nav-right { display: flex; align-items: center; gap: 1.5rem; }
    
    .nav-brand { 
        display: flex; align-items: center; gap: 0.5rem; font-size: 1.25rem; font-weight: bold; color: var(--cyan-400); 
        transition: transform 0.3s;
    }
    .nav-brand:hover { transform: scale(1.05); }
    
    .nav-links { display: flex; gap: 1.5rem; list-style: none; margin: 0; padding: 0; }
    .nav-link { 
        color: var(--slate-400); text-decoration: none; font-weight: 600; 
        transition: all 0.3s; cursor: pointer; position: relative;
    }
    .nav-link:hover, .nav-link.active { color: var(--white); }
    .nav-link::after {
        content: ''; position: absolute; width: 0; height: 2px; bottom: -4px; left: 0;
        background-color: var(--cyan-400); transition: width 0.3s;
    }
    .nav-link:hover::after, .nav-link.active::after { width: 100%; }

    /* --- BUTTONS & INPUTS --- */
    .login-button { 
        background-color: var(--cyan-500); color: var(--slate-900); border: none; 
        padding: 0.5rem 1.25rem; border-radius: 9999px; font-weight: bold; cursor: pointer; 
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .login-button:hover { 
        background-color: var(--cyan-400); 
        transform: translateY(-2px); 
        box-shadow: 0 4px 12px rgba(34, 211, 238, 0.4);
    }
    .login-button:active { transform: translateY(0); }

    .desktop-search input {
        background-color: var(--slate-800); 
        /* REMOVED: border: 1px solid var(--slate-600); */
        border: none;
        border-radius: 9999px; padding: 0.5rem 1.25rem; color: var(--white);
        font-size: 0.875rem; transition: all 0.3s; width: 250px;
    }
    .desktop-search input:focus {
        outline: none; /* REMOVED: border-color: var(--cyan-400); */ width: 320px;
        background-color: var(--slate-700);
        /* REMOVED: box-shadow: 0 0 0 3px rgba(34, 211, 238, 0.15); */
    }

    /* --- CARDS & AUCTIONS --- */
    .items-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 2rem; }
    
    .auction-card { 
        background-color: var(--slate-800); border-radius: 1.5rem; overflow: hidden; 
        /* REMOVED: border: 1px solid var(--slate-700); */
        transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275); 
        display: flex; flex-direction: column;
        position: relative;
    }
    .auction-card:hover { 
        transform: translateY(-10px) scale(1.02); 
        box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.3);
        /* REMOVED: border-color: rgba(34, 211, 238, 0.3); */
        z-index: 10;
    }
    .card-animated { opacity: 0; animation: fadeSlideUp 0.6s ease-out forwards; }
    .card-image { width: 100%; height: 240px; object-fit: cover; transition: transform 0.5s; }
    .auction-card:hover .card-image { transform: scale(1.1); }
    .card-content { padding: 1.5rem; display: flex; flex-direction: column; flex-grow: 1; z-index: 1; background-color: var(--slate-800); }
    .card-title { font-size: 1.5rem; font-weight: bold; margin-bottom: 0.5rem; color: var(--white); }
    .card-description { color: var(--slate-400); margin-bottom: 1.5rem; flex-grow: 1; line-height: 1.5; }
    .info-row { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 0; /* REMOVED: border-bottom: 1px solid var(--slate-700); */ }
    .info-value-price { font-size: 1.5rem; font-weight: 800; color: var(--white); transition: color 0.3s; }
    .info-value-price.highlight { color: var(--green-300); transform: scale(1.1); display: inline-block; }
    .timer { font-family: monospace; font-size: 1.1rem; font-weight: bold; }
    .timer.active { color: var(--green-300); }
    .timer.timer-pulse { animation: pulse-glow 2s infinite; color: var(--red-300); }
    .timer.ended { color: var(--red-300); }
    .winner-box { text-align: center; padding: 0.75rem; background-color: var(--slate-700); border-radius: 0.5rem; font-weight: bold; }

    .bid-form { display: flex; gap: 0.75rem; margin-top: 1.25rem; }
    .bid-input { 
        flex-grow: 1; background-color: var(--slate-700); /* REMOVED: border: 2px solid transparent; */ border: none;
        border-radius: 0.5rem; padding: 0.75rem; color: var(--white); font-weight: bold;
        transition: all 0.2s;
        width: 100%;
    }
    .bid-input:focus { /* REMOVED: border-color: var(--cyan-400); */ background-color: var(--slate-900); outline: none; }
    
    /* --- ARROW STYLING FIXED --- */
    .bid-input::-webkit-inner-spin-button, 
    .bid-input::-webkit-outer-spin-button {
        filter: invert(1);
        cursor: pointer;
        opacity: 0.6;
        height: 1.2rem;
        margin-left: 0.5rem;
        transition: opacity 0.2s;
    }
    .bid-input::-webkit-inner-spin-button:hover, 
    .bid-input::-webkit-outer-spin-button:hover { opacity: 1; }

    .bid-button { 
        background-image: linear-gradient(135deg, var(--cyan-500), var(--cyan-400));
        color: var(--slate-900); font-weight: 800; padding: 0.75rem 1.5rem; 
        border: none; border-radius: 0.5rem; cursor: pointer; 
        transition: all 0.3s; text-transform: uppercase; letter-spacing: 0.5px;
    }
    .bid-button:hover { transform: translateY(-2px); box-shadow: 0 0 15px rgba(34, 211, 238, 0.6); }
    .bid-button:active { transform: translateY(1px); }

    /* --- USER ID BADGE (UPDATED: GAP & STYLE) --- */
    .user-id-display { 
        margin-top: 1.5rem; 
        margin-bottom: 3rem; /* GAP ADDED HERE */
        font-size: 1rem; 
        background-color: var(--slate-800); 
        /* REMOVED: border: 1px solid var(--slate-700); */
        border-radius: 9999px; 
        padding: 0.75rem 2rem; 
        width: fit-content;    
        margin-left: auto; 
        margin-right: auto; 
        display: flex;         
        justify-content: center;
        align-items: center;
        gap: 0.75rem;          
        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3);
        animation: fadeSlideUp 0.8s ease-out;
    }
    .user-id-label { color: var(--slate-400); font-weight: 600; }
    .user-id-value { 
        font-family: 'Courier New', monospace; 
        color: var(--cyan-400); 
        font-weight: 800; 
        letter-spacing: 1px;
        background-color: rgba(34, 211, 238, 0.1); 
        padding: 0.2rem 0.6rem;
        border-radius: 0.3rem;
    }

    /* --- LOGIN & FORMS --- */
    .login-container { display: flex; justify-content: center; align-items: center; flex-grow: 1; padding: 2rem 1rem; }
    .login-form { 
        background-color: var(--slate-800); padding: 3rem; border-radius: 1.5rem; 
        /* REMOVED: border: 1px solid var(--slate-700); */ width: 100%; max-width: 480px; 
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
        animation: fadeSlideUp 0.6s ease-out;
    }
    .login-title { font-size: 2rem; font-weight: bold; text-align: center; margin-bottom: 0.5rem; }
    .login-subtitle { text-align: center; color: var(--slate-400); margin-bottom: 2rem; }
    .form-group { margin-bottom: 1.5rem; }
    .form-group label { display: block; margin-bottom: 0.5rem; font-weight: 600; }
    .form-group input, .form-group textarea { width: 100%; background-color: var(--slate-700); /* REMOVED: border: 1px solid var(--slate-600); */ border: none; border-radius: 0.5rem; padding: 0.75rem; color: var(--white); }

    .login-form-button { 
        width: 100%; background-image: linear-gradient(to right, var(--cyan-500), var(--cyan-400)); 
        color: var(--slate-900); font-weight: bold; padding: 1rem; border: none; 
        border-radius: 0.5rem; cursor: pointer; transition: all 0.3s; font-size: 1.1rem; margin-top: 1rem;
    }
    .login-form-button:hover { transform: translateY(-3px); box-shadow: 0 10px 20px rgba(6, 182, 212, 0.3); }

    /* --- SKELETON LOADING --- */
    .skeleton-card { background-color: var(--slate-800); border-radius: 1rem; padding: 1rem; /* REMOVED: border: 1px solid var(--slate-700); */ }
    .shimmer { animation: shimmer 2s infinite linear; background: linear-gradient(to right, var(--slate-800) 4%, var(--slate-700) 25%, var(--slate-800) 36%); background-size: 1000px 100%; }
    .skeleton-image { height: 200px; width: 100%; border-radius: 0.5rem; margin-bottom: 1rem; }
    .skeleton-line { height: 20px; margin-bottom: 0.5rem; border-radius: 4px; }
    .skeleton-line.short { width: 60%; }

    /* --- TYPOGRAPHY & HEADER --- */
    .gradient-text { 
        background-image: linear-gradient(to right, #22d3ee, #3b82f6, #818cf8); 
        -webkit-background-clip: text; background-clip: text; color: transparent; 
        display: inline-block;
    }
    .main-title { 
        font-size: 2.5rem; font-weight: 800; letter-spacing: -0.05em; margin-bottom: 0.5rem;
        animation: float 6s ease-in-out infinite;
    }
    @media (min-width: 640px) { .main-title { font-size: 3.5rem; } }
    .subtitle { color: var(--slate-400); margin-top: 0.5rem; font-size: 1.125rem; }

    /* --- ADMIN PANEL --- */
    .admin-panel { padding: 1rem 0; }
    .admin-section { background-color: var(--slate-800); padding: 1.5rem; border-radius: 1rem; margin-top: 2rem; transition: transform 0.3s; }
    .admin-section:hover { transform: translateY(-5px); }
    .admin-section-title { font-size: 1.5rem; font-weight: bold; margin-bottom: 1.5rem; /* REMOVED: border-bottom: 1px solid var(--slate-700); */ padding-bottom: 0.75rem; }
    .add-item-form .form-grid { display: grid; grid-template-columns: 1fr; gap: 1.5rem; }
    @media (min-width: 768px) { .add-item-form .form-grid { grid-template-columns: 1fr 1fr; } .form-group.full-width { grid-column: 1 / -1; } }
    .add-item-form button { margin-top: 1.5rem; max-width: 200px; }
    .admin-table { width: 100%; border-collapse: collapse; }
    .admin-table th, .admin-table td { padding: 0.75rem 1rem; text-align: left; /* REMOVED: border-bottom: 1px solid var(--slate-700); */ }
    .status-badge { padding: 0.35rem 0.75rem; border-radius: 9999px; font-size: 0.75rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; }
    .status-badge.active { background-color: rgba(20, 83, 45, 0.5); color: var(--green-300); /* REMOVED: border: 1px solid var(--green-900); */ }
    .status-badge.ended { background-color: rgba(127, 29, 29, 0.5); color: var(--red-300); /* REMOVED: border: 1px solid var(--red-900); */ }
    .status-badge.suspended { background-color: var(--orange-900); color: var(--orange-300); }
    
    .logout-button { background-color: #ef4444; }
    .admin-panel-button { background-color: #a855f7; }
    .actions-cell { display: flex; gap: 0.5rem; }
    .action-button { border: none; padding: 0.3rem 0.6rem; border-radius: 0.25rem; cursor: pointer; font-size: 0.75rem; font-weight: bold; transition: opacity 0.2s; }
    .action-button:hover { opacity: 0.8; }
    .action-button.activate { background-color: var(--green-900); color: var(--green-300); }
    .action-button.suspend { background-color: var(--orange-900); color: var(--orange-300); }
    .action-button.delete { background-color: var(--red-900); color: var(--red-300); }

    /* --- OTHER UTILS --- */
    .error-box { text-align: center; color: #fca5a5; background-color: rgba(127, 29, 29, 0.3); padding: 1rem; border-radius: 0.5rem; /* REMOVED: border: 1px solid #7f1d1d; */ }
    .error-box.small { padding: 0.75rem; margin-bottom: 1.5rem; }

    /* Mobile Sidebar & Other defaults from original... */
    .hamburger-menu { display: none; background: none; border: none; color: var(--white); cursor: pointer; }
    .sidebar-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background-color: rgba(0,0,0,0.6); z-index: 99; opacity: 0; visibility: hidden; transition: all 0.3s; backdrop-filter: blur(4px); }
    .sidebar-overlay.open { opacity: 1; visibility: visible; }
    .sidebar { position: fixed; top: 0; left: 0; width: 280px; height: 100%; background-color: var(--slate-900); z-index: 100; transform: translateX(-100%); transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1); padding: 1.5rem; display: flex; flex-direction: column; /* REMOVED: border-right: 1px solid var(--slate-700); */ }
    .sidebar.open { transform: translateX(0); }
    .sidebar-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem; }
    .sidebar-title { font-size: 1.5rem; font-weight: bold; }
    .close-button { background: none; border: none; color: var(--white); font-size: 2rem; cursor: pointer; }
    .mobile-search { margin-bottom: 2rem; }
    .mobile-search input { width: 100%; background-color: var(--slate-700); /* REMOVED: border: 1px solid var(--slate-600); */ border: none; border-radius: 0.5rem; padding: 0.75rem; color: var(--white); }
    .sidebar-links { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 1rem; }
    .sidebar-link { color: var(--slate-400); text-decoration: none; font-size: 1.125rem; font-weight: 600; display: block; padding: 0.75rem 1rem; border-radius: 0.75rem; transition: all 0.2s; cursor: pointer; }
    .sidebar-link.active, .sidebar-link:hover { background-color: var(--slate-800); color: var(--cyan-400); transform: translateX(5px); }
    @media (max-width: 1024px) { .desktop-links, .desktop-search { display: none; } .hamburger-menu { display: block; } }
    
    /* Footer & About Us (kept clean) */
    .footer { background-color: var(--slate-900); /* REMOVED: border-top: 1px solid var(--slate-800); */ margin-top: auto; }
    .footer-content { max-width: 1280px; margin: 0 auto; padding: 4rem 1rem 2rem; color: var(--slate-400); }
    .footer-grid { display: grid; grid-template-columns: repeat(1, 1fr); gap: 3rem; margin-bottom: 3rem; }
    @media (min-width: 640px) { .footer-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (min-width: 1024px) { .footer-grid { grid-template-columns: repeat(4, 1fr); } }
    .footer-title { font-size: 1.125rem; font-weight: bold; color: var(--white); margin-bottom: 1rem; }
    .footer-column.about p { line-height: 1.6; }
    .footer-links { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.5rem; }
    .footer-links a { color: var(--slate-400); text-decoration: none; transition: color 0.3s; }
    .footer-links a:hover { color: var(--cyan-400); }
    .social-links { display: flex; gap: 1rem; margin-top: 1rem; }
    .social-link svg { color: var(--slate-500); transition: color 0.3s; }
    .social-link:hover svg { color: var(--cyan-400); }
    .newsletter-form { display: flex; flex-direction: column; gap: 0.5rem; }
    .newsletter-input { background-color: var(--slate-700); /* REMOVED: border: 1px solid var(--slate-600); */ border: none; border-radius: 0.5rem; padding: 0.75rem; color: var(--white); }
    .newsletter-button { background-color: var(--cyan-500); color: var(--slate-900); border: none; padding: 0.75rem; border-radius: 0.5rem; font-weight: bold; cursor: pointer; }
    .footer-bottom { /* REMOVED: border-top: 1px solid var(--slate-700); */ padding-top: 1.5rem; text-align: center; font-size: 0.875rem; }

    /* Settings Page */
    .settings-container { max-width: 1024px; margin: 2rem auto; }
    .settings-layout { display: grid; grid-template-columns: 1fr; gap: 2rem; margin-top: 2rem; }
    @media (min-width: 768px) { .settings-layout { grid-template-columns: 240px 1fr; } }
    .settings-sidebar .settings-menu a { display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem 1rem; border-radius: 0.5rem; color: var(--slate-400); text-decoration: none; font-weight: 600; cursor: pointer; transition: all 0.2s; }
    .settings-sidebar .settings-menu a:hover { background-color: var(--slate-700); color: var(--white); }
    .settings-sidebar .settings-menu a.active { background-color: var(--slate-800); color: var(--cyan-400); border-left: 3px solid var(--cyan-400); }
    .settings-content .settings-card { background-color: var(--slate-800); border-radius: 1rem; padding: 2rem; /* REMOVED: border: 1px solid var(--slate-700); */ }
    .settings-title { font-size: 1.5rem; font-weight: bold; margin-bottom: 1.5rem; }
    .profile-picture-section { display: flex; align-items: center; gap: 1rem; margin-bottom: 2rem; }
    .profile-avatar { width: 100px; height: 100px; border-radius: 50%; /* REMOVED: border: 3px solid var(--slate-600); */ }
    .profile-picture-actions .upload-button { background-color: var(--slate-600); color: var(--white); padding: 0.5rem 1rem; border-radius: 0.5rem; cursor: pointer; }
    .profile-picture-actions p { font-size: 0.875rem; color: var(--slate-500); margin-top: 0.5rem; }
    .notification-toggle { display: flex; justify-content: space-between; align-items: center; padding: 1rem 0; /* REMOVED: border-bottom: 1px solid var(--slate-700); */ }
    .notification-toggle label { font-weight: 600; }
    .notification-toggle input[type="checkbox"] { width: 1.5rem; height: 1.5rem; accent-color: var(--cyan-500); }

    .about-us-container .about-section { margin-top: 3rem; max-width: 960px; margin-left: auto; margin-right: auto; animation: fadeSlideUp 0.8s ease-out; }
    .about-us-container .about-section > p { color: var(--slate-400); line-height: 1.7; text-align: center; font-size: 1.125rem; }
    .why-choose-us-grid, .team-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1.5rem; }
    .feature-card, .team-member-card { background-color: var(--slate-800); padding: 2rem; border-radius: 1rem; /* REMOVED: border: 1px solid var(--slate-700); */ text-align: center; transition: all 0.3s; }
    .feature-card:hover, .team-member-card:hover { transform: translateY(-10px); /* REMOVED: border-color: var(--cyan-500); */ box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3); }
    .feature-card svg { color: var(--cyan-400); margin-bottom: 1rem; }
    .feature-card h3, .team-member-card h3 { font-size: 1.25rem; font-weight: 600; color: var(--white); margin-bottom: 0.5rem; }
    .feature-card p { font-size: 1rem; line-height: 1.6; color: var(--slate-400); }
    .team-member-avatar { width: 120px; height: 120px; border-radius: 50%; /* REMOVED: border: 3px solid var(--slate-700); */ margin: 0 auto 1.5rem auto; display: block; }
    .team-member-role { color: var(--cyan-300); font-weight: 600; margin-bottom: 1rem; }
    .team-member-bio { font-size: 1rem; color: var(--slate-400); margin-bottom: 1.5rem; line-height: 1.6; }
    .team-member-socials { display: flex; justify-content: center; gap: 1rem; }
    .team-member-socials a svg { color: var(--slate-500); transition: color 0.3s; }
    .team-member-socials a:hover svg { color: var(--cyan-400); }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App implements OnInit, OnDestroy {
  // --- Signals ---
  auctionItems = signal<AuctionItem[]>([]);
  users = signal<User[]>([]);
  userId = signal<string>('');
  isLoading = signal<boolean>(true);
  error = signal<string | null>(null);
  isMobileMenuOpen = signal<boolean>(false);
  currentView = signal<View>('home');
  isAdminLoggedIn = signal<boolean>(false);
  isUserLoggedIn = signal<boolean>(false);
  adminLoginError = signal<string | null>(null);
  userLoginError = signal<string | null>(null);
  activeSettingsTab = signal<'profile' | 'security' | 'notifications'>('profile');
  currentUser = signal<User | null>(null);

  // --- Search Logic ---
  searchTerm: string = '';
  searchQuery = signal<string>('');

  visibleAuctionItems = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const items = this.auctionItems();
    if (!query) return items;
    return items.filter(item => item.name.toLowerCase().includes(query));
  });

  handleSearch() {
    const term = this.searchTerm.trim();
    const matches = this.auctionItems().filter(i => i.name.toLowerCase().includes(term.toLowerCase()));
    if (matches.length === 0 && term !== '') {
        alert('No items found matching: ' + term);
        this.searchTerm = '';
        this.searchQuery.set('');
    } else {
        this.searchQuery.set(term);
    }
  }

  // --- Component State ---
  bidAmounts: { [key: string]: number | null } = {};
  adminCredentials = { email: '', password: '' };
  userCredentials = { email: '', password: '' };
  signupData = { name: '', email: '', password: '', confirmPassword: '' };
  newUser = { name: '', email: '', password: '' };
  newAdmin = { name: '', email: '', password: '' };
  editingUserId = signal<string | null>(null);
  editingUserData = { name: '', email: '' };
  userProfileData = { name: '', bio: '', profilePictureUrl: '' };
  notificationPrefsData = { outbid: true, endingSoon: true, newsletter: false };
  changePasswordData = { currentPassword: '', newPassword: '', confirmPassword: '' };
  newItem: {
    name: string;
    description: string;
    startingPrice: number | null;
    imageUrl: string;
    durationInMinutes: number | null;
  } = { name: '', description: '', startingPrice: null, imageUrl: '', durationInMinutes: null };
  
  // [NEW] Newsletter Logic
  newsletterEmail: string = '';

  private timerInterval: any;
  private autoBidInterval: any;

  constructor(private http: HttpClient, @Inject(PLATFORM_ID) private platformId: Object) { }

  ngOnInit() {
    this.userId.set('user-' + Math.random().toString(36).substring(2, 9));

    if (isPlatformBrowser(this.platformId)) {
      const token = localStorage.getItem('token');
      if (token) {
        this.isUserLoggedIn.set(true);
        this.fetchCurrentUser();
      }
    }

    setTimeout(() => {
      this.setupMockData();
    }, 1500);
    this.timerInterval = setInterval(() => this.updateTimers(), 1000);
    this.startAutoBidding();
  }

  ngOnDestroy() {
    if (this.timerInterval) { clearInterval(this.timerInterval); }
    if (this.autoBidInterval) { clearTimeout(this.autoBidInterval); }
  }

  // --- View Management ---
  setView(view: View, event?: Event) {
    event?.preventDefault();
    this.currentView.set(view);
    if (view === 'adminPanel' && this.isAdminLoggedIn()) {
      this.fetchUsers();
    }
  }

  closeMenu(event?: Event) {
    event?.preventDefault();
    this.isMobileMenuOpen.set(false);
  }

  setViewAndCloseMenu(view: View, event?: Event) {
    event?.preventDefault();
    this.setView(view);
    this.closeMenu();
  }

  toggleMobileMenu() { this.isMobileMenuOpen.set(!this.isMobileMenuOpen()); }

  // --- Authentication ---
  handleAdminLogin(event: Event) {
    event.preventDefault();
    this.adminLoginError.set(null);
    const apiUrl = 'http://localhost:3000/api/admins/login';
    this.http.post<any>(apiUrl, this.adminCredentials).subscribe({
      next: (response) => {
        this.isAdminLoggedIn.set(true);
        this.setView('adminPanel');
        this.adminCredentials = { email: '', password: '' };
      },
      error: (err) => {
        this.adminLoginError.set(err.error.msg || 'Login failed.');
      }
    });
  }

  handleUserLogin(event: Event) {
    event.preventDefault();
    this.userLoginError.set(null);
    const apiUrl = 'http://localhost:3000/api/users/login';
    this.http.post<{ token: string, user: User }>(apiUrl, this.userCredentials).subscribe({
      next: (response) => {
        if (isPlatformBrowser(this.platformId)) {
          localStorage.setItem('token', response.token);
        }
        this.isUserLoggedIn.set(true);
        this.currentUser.set(response.user);
        this.userId.set(response.user._id);
        this.initializeFormStates(response.user);
        this.setView('home');
        this.userCredentials = { email: '', password: '' };
      },
      error: (err) => {
        this.userLoginError.set(err.error.msg || 'Login failed. Please check your credentials.');
      }
    });
  }

  handleUserSignup(event: Event) {
    event.preventDefault();
    if (this.signupData.password !== this.signupData.confirmPassword) {
      alert('Passwords do not match.');
      return;
    }
    const apiUrl = 'http://localhost:3000/api/users';
    const { name, email, password } = this.signupData;
    this.http.post<any>(apiUrl, { name, email, password }).subscribe({
      next: () => {
        alert('Account created successfully!');
        this.signupData = { name: '', email: '', password: '', confirmPassword: '' };
        this.setView('userLogin');
      },
      error: (err) => alert(`Signup failed: ${err.error.msg || 'An error occurred.'}`)
    });
  }

  logout() {
    this.isAdminLoggedIn.set(false);
    this.isUserLoggedIn.set(false);
    this.currentUser.set(null);
    this.userId.set('guest-' + Math.random().toString(36).substring(2, 9));
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem('token');
    }
    this.setView('home');
  }

  // --- User Settings ---
  fetchCurrentUser() {
    if (isPlatformBrowser(this.platformId)) {
      const token = localStorage.getItem('token');
      if (!token) return;

      const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });
      this.http.get<User>('http://localhost:3000/api/users/me', { headers }).subscribe({
        next: (user) => {
          this.currentUser.set(user);
          this.userId.set(user._id);
          this.initializeFormStates(user);
        },
        error: (err) => {
          console.error('Failed to fetch user data', err);
          this.logout();
        }
      });
    }
  }

  private initializeFormStates(user: User) {
    this.userProfileData = {
      name: user.name,
      bio: user.bio || '',
      profilePictureUrl: user.profilePictureUrl || 'https://placehold.co/100x100/334155/E2E8F0?text=Avatar'
    };
    if (user.notificationPreferences) {
      this.notificationPrefsData = { ...user.notificationPreferences };
    }
  }

  handleUpdateProfile(event: Event) {
    event.preventDefault();
    const token = localStorage.getItem('token');
    if (!token) {
      alert('Authentication error. Please log in again.');
      return;
    }
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });
    const apiUrl = 'http://localhost:3000/api/users/profile';

    this.http.put<User>(apiUrl, this.userProfileData, { headers }).subscribe({
      next: (updatedUser) => {
        this.currentUser.set(updatedUser);
        this.initializeFormStates(updatedUser);
        alert('Profile updated successfully!');
      },
      error: (err) => {
        alert(`Failed to update profile: ${err.error.msg || 'Please try again.'}`);
      }
    });
  }

  handleUpdateNotifications() {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('Authentication error. Please login again.');
      return;
    }
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });
    const apiUrl = 'http://localhost:3000/api/users/notifications';

    this.http.put(apiUrl, this.notificationPrefsData, { headers }).subscribe({
      next: (response: any) => {
        alert("Success!\nNotification Preferences saved.");
      },
      error: (err) => {
        alert(`Save Failed!\nError: ${err.error?.msg || err.message}`);
      }
    });
  }

  handleProfilePictureChange(event: any) {
    const file = event.target.files[0];
    if (file) {
      alert("File upload functionality is not yet implemented in this demo.");
    }
  }

  handleChangePassword(event: Event) {
    event.preventDefault();
    if (this.changePasswordData.newPassword !== this.changePasswordData.confirmPassword) {
      alert('New password and confirm password do not match.');
      return;
    }
    if (!this.changePasswordData.currentPassword || !this.changePasswordData.newPassword) {
      alert('Please fill in all fields.');
      return;
    }

    if (isPlatformBrowser(this.platformId)) {
      const token = localStorage.getItem('token');
      if (!token) {
        alert('You are not logged in. Please log in again.');
        this.setView('userLogin');
        return;
      }

      const apiUrl = 'http://localhost:3000/api/users/change-password';
      const headers = new HttpHeaders({
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      });

      const body = {
        currentPassword: this.changePasswordData.currentPassword,
        newPassword: this.changePasswordData.newPassword
      };

      this.http.put(apiUrl, body, { headers }).subscribe({
        next: (response) => {
          alert('Password updated successfully!');
          this.changePasswordData = { currentPassword: '', newPassword: '', confirmPassword: '' };
        },
        error: (err) => {
          console.error('Password change failed:', err);
          alert(`Error: ${err.error.msg || 'Failed to update password. Please try again.'}`);
        }
      });
    }
  }

  // --- Admin Panel Actions ---
  fetchUsers() {
    const apiUrl = 'http://localhost:3000/api/users';
    this.http.get<User[]>(apiUrl).subscribe({
      next: (data) => {
        this.users.set(data);
      },
      error: (err) => console.error('Error fetching users:', err)
    });
  }

  handleCreateAdmin(event: Event) {
    event.preventDefault();
    if (!this.newAdmin.name || !this.newAdmin.email || !this.newAdmin.password) {
      alert('Please fill all admin fields.');
      return;
    }
    const apiUrl = 'http://localhost:3000/api/admins/register';
    this.http.post<any>(apiUrl, this.newAdmin).subscribe({
      next: (response) => {
        alert('Admin created successfully!');
        this.newAdmin = { name: '', email: '', password: '' };
      },
      error: (err) => alert(`Failed to create admin: ${err.error.msg || 'An error occurred.'}`)
    });
  }

  handleAddItem(event: Event) {
    event.preventDefault();
    if (!this.newItem.name || !this.newItem.startingPrice || !this.newItem.durationInMinutes) return;
    const newItemToAdd: AuctionItem = {
      id: 'item-' + Date.now(),
      name: this.newItem.name,
      description: this.newItem.description,
      imageUrl: this.newItem.imageUrl || `https://placehold.co/600x400/334155/E2E8F0?text=${this.newItem.name.replace(/\s/g, '+')}`,
      startingPrice: this.newItem.startingPrice,
      currentPrice: this.newItem.startingPrice,
      highestBidder: 'None',
      endTime: new Date(new Date().getTime() + this.newItem.durationInMinutes * 60000),
      timeLeft: '',
      status: 'active',
      totalSecondsLeft: this.newItem.durationInMinutes * 60
    };
    const { timeLeft, totalSecondsLeft } = this.calculateTimeLeft(newItemToAdd.endTime);
    newItemToAdd.timeLeft = timeLeft;
    newItemToAdd.totalSecondsLeft = totalSecondsLeft;
    this.auctionItems.update(items => [...items, newItemToAdd]);
    this.newItem = { name: '', description: '', startingPrice: null, imageUrl: '', durationInMinutes: null };
  }

  // --- [NEW] Function to Toggle Item Status ---
  toggleItemStatus(itemId: string, newStatus: 'active' | 'disabled') {
    this.auctionItems.update(items => 
      items.map(item => {
        if (item.id === itemId) {
            return { ...item, status: newStatus };
        }
        return item;
      })
    );
    const msg = newStatus === 'active' ? 'Item Activated!' : 'Item Disabled!';
    alert(msg);
  }

  handleCreateUser(event: Event) {
    event.preventDefault();
    if (!this.newUser.name || !this.newUser.email || !this.newUser.password) {
      alert('Please fill in all user fields.');
      return;
    }
    const apiUrl = 'http://localhost:3000/api/users';
    const userData = { name: this.newUser.name, email: this.newUser.email, password: this.newUser.password };
    this.http.post<any>(apiUrl, userData).subscribe({
      next: (response) => {
        alert('User created successfully!');
        this.newUser = { name: '', email: '', password: '' };
        this.fetchUsers();
      },
      error: (err) => alert(`Error: ${err.error.msg || 'Could not create user.'}`)
    });
  }

  editUser(user: User) {
    this.editingUserId.set(user._id);
    this.editingUserData = { name: user.name, email: user.email };
  }

  cancelEdit() {
    this.editingUserId.set(null);
  }

  saveUserUpdate(userId: string) {
    const apiUrl = `http://localhost:3000/api/users/${userId}`;
    this.http.put<User>(apiUrl, this.editingUserData).subscribe({
      next: () => {
        this.fetchUsers();
        this.cancelEdit();
      },
      error: (err) => alert('Failed to update user.')
    });
  }

  deleteUser(userId: string) {
    if (confirm("Are you sure you want to delete this user?")) {
      const apiUrl = `http://localhost:3000/api/users/${userId}`;
      this.http.delete(apiUrl).subscribe({
        next: () => {
          alert('User deleted successfully.');
          this.fetchUsers();
        },
        error: (err) => alert('Failed to delete user.')
      });
    }
  }

  // --- [NEW] Newsletter Handler ---
  handleNewsletterSubmit(event: Event) {
    event.preventDefault();
    if (this.newsletterEmail.trim()) {
        alert(`Thank you for subscribing!\nWe have sent a confirmation to ${this.newsletterEmail}`);
        this.newsletterEmail = '';
    } else {
        alert('Please enter a valid email address.');
    }
  }

  // --- Mock Data & Bidding Logic ---
  private setupMockData() {
    this.isLoading.set(true);
    const sampleItems = [
      { id: 'item-1', name: "Vintage Leather Jacket", description: "A classic 1980s biker jacket...", imageUrl: "https://media.istockphoto.com/id/1142243709/photo/classic-vintage-black-leather-bikers-jacket-shot-from-the-front-isolated-on-white.jpg?s=2048x2048&w=is&k=20&c=Udfqc6RKsxNphS4S75rHZORE7ZM22tcf3ETnZjU4aWg=", startingPrice: 5000, currentPrice: 5000, highestBidder: 'None', endTime: new Date(new Date().getTime() + 1 * 60000) },
      { id: 'item-2', name: "Antique Pocket Watch", description: "A gold-plated mechanical pocket watch...", imageUrl: "https://images.unsplash.com/photo-1634141628215-732e10d16bec?q=80&w=687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D", startingPrice: 12000, currentPrice: 12000, highestBidder: 'None', endTime: new Date(new Date().getTime() + 2 * 60000) },
      { id: 'item-3', name: "Signed Football", description: "A football signed by the legendary player...", imageUrl: "https://images.unsplash.com/photo-1589487391730-58f20eb2c308?q=80&w=1174&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D", startingPrice: 8500, currentPrice: 8500, highestBidder: 'None', endTime: new Date(new Date().getTime() + 3 * 60000) }
    ];
    const itemsWithTime: AuctionItem[] = sampleItems.map(item => {
      const { timeLeft, totalSecondsLeft } = this.calculateTimeLeft(item.endTime);
      return { ...item, timeLeft, totalSecondsLeft, status: new Date() < item.endTime ? 'active' : 'ended' };
    });
    this.auctionItems.set(itemsWithTime);
    this.isLoading.set(false);
  }

  placeBid(event: Event, itemId: string, currentPrice: number) {
    event.preventDefault();
    const bidAmount = this.bidAmounts[itemId];
    if (!bidAmount || bidAmount <= currentPrice) {
      alert(`Your bid must be higher than the current price of ₹${currentPrice.toLocaleString('en-IN')}.`);
      return;
    }
    
    const itemToUpdate = this.auctionItems().find(i => i.id === itemId);
    
    // [NEW] Check for disabled status
    if (itemToUpdate?.status === 'disabled') {
        alert('This auction has been disabled by the admin.');
        return;
    }

    if (itemToUpdate?.status === 'ended') {
      alert('This auction has already ended.');
      return;
    }

    this.auctionItems.update(items =>
      items.map(item =>
        item.id === itemId
          ? { ...item, currentPrice: bidAmount, highestBidder: this.userId(), justBid: true }
          : item
      )
    );
    this.bidAmounts[itemId] = null;
    setTimeout(() => {
      this.auctionItems.update(items =>
        items.map(item =>
          item.id === itemId ? { ...item, justBid: false } : item
        )
      );
    }, 1000);
  }

  private startAutoBidding() {
    const scheduleNextBid = () => {
      const randomDelay = Math.random() * (8000 - 3000) + 3000;
      this.autoBidInterval = setTimeout(() => {
        this.simulateBidding();
        scheduleNextBid();
      }, randomDelay);
    };
    scheduleNextBid();
  }

  private simulateBidding() {
    const activeItems = this.auctionItems().filter(item => item.status === 'active');
    if (activeItems.length === 0) return;

    const itemToBidOn = activeItems[Math.floor(Math.random() * activeItems.length)];

    if (itemToBidOn.highestBidder.startsWith('bot-')) {
      if (Math.random() < 0.5) return;
    }

    const increment = itemToBidOn.currentPrice * (Math.random() * 0.1 + 0.05);
    const newBid = Math.ceil((itemToBidOn.currentPrice + increment) / 10) * 10;
    const botBidderId = 'bot-' + Math.random().toString(36).substring(2, 9);

    this.auctionItems.update(items =>
      items.map(item =>
        item.id === itemToBidOn.id
          ? { ...item, currentPrice: newBid, highestBidder: botBidderId, justBid: true }
          : item
      )
    );

    setTimeout(() => {
      this.auctionItems.update(items =>
        items.map(item =>
          item.id === itemToBidOn.id ? { ...item, justBid: false } : item
        )
      );
    }, 1000);
  }

  handleAuctionEnd(item: AuctionItem) {
    if (item.highestBidder === 'None') {
      console.log(`Auction for ${item.name} ended without bids.`);
      return;
    }
    const winnerData = {
      itemId: item.id, itemName: item.name, winningBid: item.currentPrice,
      winnerId: item.highestBidder, auctionEndTime: item.endTime
    };
    const apiUrl = 'http://localhost:3000/api/winners';
    this.http.post<any>(apiUrl, winnerData).subscribe({
      next: (response) => console.log('Winner details saved:', response),
      error: (err) => console.error('Error saving winner:', err)
    });
  }

  private updateTimers() {
    this.auctionItems.update(items =>
      items.map(item => {
        if (item.status === 'ended') return item;
        
        // If disabled, we might want to still tick down OR pause.
        // Currently logic just updates time but status is 'disabled' so bidding is blocked.
        const { timeLeft, totalSecondsLeft } = this.calculateTimeLeft(item.endTime);
        
        // Only auto-end if active. If disabled, let admin handle or auto-end too.
        // Let's assume disabled items also expire.
        const newStatus = (new Date() < item.endTime) ? item.status : 'ended';
        
        if (item.status === 'active' && newStatus === 'ended') {
          this.handleAuctionEnd(item);
        }
        return { ...item, timeLeft, totalSecondsLeft, status: newStatus };
      })
    );
  }

  private calculateTimeLeft(endTime: Date): { timeLeft: string; totalSecondsLeft: number } {
    const now = new Date();
    const difference = endTime.getTime() - now.getTime();
    if (difference <= 0) { return { timeLeft: "00:00:00", totalSecondsLeft: 0 }; }
    const totalSecondsLeft = Math.floor(difference / 1000);
    const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((difference / 1000 / 60) % 60);
    const seconds = Math.floor((difference / 1000) % 60);
    return {
      timeLeft: `${this.pad(hours)}:${this.pad(minutes)}:${this.pad(seconds)}`,
      totalSecondsLeft
    };
  }

  private pad(num: number) {
    return num < 10 ? '0' + num : num.toString();
  }
}     