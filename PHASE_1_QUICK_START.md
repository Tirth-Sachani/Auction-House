# Phase 1 Quick Start - Firebase Setup

## ✅ Current Status

- ✅ Firebase SDK installed
- ✅ Angular app compiling successfully
- ✅ Development server running on `http://localhost:4200`
- ✅ Code files ready

## 🚀 Next: Complete Firebase Setup (30 minutes)

### Step 1: Create Firebase Project
1. Go to https://console.firebase.google.com
2. Click **"Create a new project"**
3. Enter name: `auction-system`
4. Accept terms and click **"Create project"**
5. Wait for project creation (2-3 minutes)

### Step 2: Enable Firestore Database
1. In Firebase Console, click **"Build"** in left menu
2. Click **"Firestore Database"**
3. Click **"Create database"**
4. Select location (closest to you)
5. Choose **"Production mode"**
6. Click **"Create"**

### Step 3: Enable Firebase Authentication
1. In Firebase Console, click **"Build"** > **"Authentication"**
2. Click **"Get started"**
3. Click **"Email/Password"** provider
4. Toggle **"Enable"**
5. Click **"Save"**

### Step 4: Get Firebase Configuration
1. Go to **"Project Settings"** (gear icon, top right)
2. Click **"Your apps"** section
3. Click **"Web"** icon (</> symbol)
4. Enter app name: `auction-app`
5. Click **"Register app"**
6. Copy the Firebase config object (looks like below):

```javascript
const firebaseConfig = {
  apiKey: "AIzaSyDxxx...",
  authDomain: "auction-system-xxx.firebaseapp.com",
  projectId: "auction-system-xxx",
  storageBucket: "auction-system-xxx.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef123456"
};
```

### Step 5: Update Environment File
1. Open `src/environments/environment.ts`
2. Replace the firebase config with your actual config
3. Save the file

Example:
```typescript
export const environment = {
  production: false,
  firebase: {
    apiKey: "AIzaSyDxxx...",
    authDomain: "auction-system-xxx.firebaseapp.com",
    projectId: "auction-system-xxx",
    storageBucket: "auction-system-xxx.appspot.com",
    messagingSenderId: "123456789",
    appId: "1:123456789:web:abcdef123456"
  }
};
```

### Step 6: Install Firebase CLI
```bash
npm install -g firebase-tools
```

### Step 7: Login to Firebase
```bash
firebase login
```

This opens a browser window. Sign in with your Google account.

### Step 8: Initialize Firebase in Project
```bash
firebase init
```

When prompted:
- Select: **Firestore**, **Functions**, **Hosting**
- Use existing project: Select your project
- Accept defaults for most options
- For hosting: Use `dist/my-angular-app/browser` as public directory

### Step 9: Publish Security Rules
1. Go to **Firestore > Rules** in Firebase Console
2. Replace default rules with content from `firebase-security-rules.txt`
3. Click **"Publish"**

### Step 10: Verify Setup
```bash
firebase projects:list
```

You should see your project listed.

## ✅ Phase 1 Checklist

- [ ] Firebase project created
- [ ] Firestore database enabled
- [ ] Authentication enabled (Email/Password)
- [ ] Firebase config copied to environment.ts
- [ ] Firebase CLI installed
- [ ] Firebase login completed
- [ ] Firebase init completed
- [ ] Security rules published
- [ ] `firebase projects:list` shows your project

## 🎯 Success Criteria

Phase 1 is complete when:
- ✅ Firebase project created
- ✅ Firestore accessible
- ✅ Authentication working
- ✅ Environment configured
- ✅ `npm start` runs without errors

## 📝 Notes

- Keep your Firebase config secure
- Never commit `firebase-service-account.json` to git
- Use environment variables for sensitive data

## 🚀 After Phase 1

Once complete:
1. Move to **Phase 2: Data Migration**
2. Follow `MONGODB_TO_FIRESTORE_MIGRATION.md`
3. Run `node migrate.js` to migrate data

---

**Estimated time: 30 minutes**

**Status**: Phase 1 - In Progress ⏳
