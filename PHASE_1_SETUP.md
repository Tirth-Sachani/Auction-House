# Phase 1: Firebase Setup - Getting Started

## ✅ Completed Steps

- [x] Firebase SDK installed (`npm install firebase`)
- [x] Environment configuration files created
- [x] Project structure ready

## 📋 Next Steps (Complete These Now)

### Step 1: Create Firebase Project (5 minutes)

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Click "Create a new project"
3. Enter project name: `auction-system` (or your preferred name)
4. Accept terms and click "Create project"
5. Wait for project to be created

### Step 2: Enable Firestore Database (5 minutes)

1. In Firebase Console, go to **Build > Firestore Database**
2. Click **Create database**
3. Choose location (closest to your users)
4. Start in **Production mode** (we'll update security rules)
5. Click **Create**

### Step 3: Enable Firebase Authentication (3 minutes)

1. Go to **Build > Authentication**
2. Click **Get started**
3. Click **Email/Password** provider
4. Enable it and click **Save**

### Step 4: Get Firebase Configuration (5 minutes)

1. Go to **Project Settings** (gear icon)
2. Click **Your apps** section
3. Click **Web** icon to add a web app
4. Enter app name: `auction-app`
5. Click **Register app**
6. Copy the Firebase config object
7. Paste it into `src/environments/environment.ts`

Example config:
```javascript
firebase: {
  apiKey: "AIzaSyDxxx...",
  authDomain: "auction-system-xxx.firebaseapp.com",
  projectId: "auction-system-xxx",
  storageBucket: "auction-system-xxx.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef123456"
}
```

### Step 5: Install Firebase CLI (5 minutes)

```bash
npm install -g firebase-tools
```

### Step 6: Login to Firebase

```bash
firebase login
```

This will open a browser window. Sign in with your Google account.

### Step 7: Initialize Firebase in Project

```bash
firebase init
```

When prompted:
- Select: **Firestore**, **Functions**, **Hosting**
- Use existing project: Select your project
- Accept defaults for most options
- For hosting: Use `dist/my-angular-app/browser` as public directory

### Step 8: Verify Setup

```bash
firebase projects:list
```

You should see your project listed.

## 📁 Files Created

- `src/environments/environment.ts` - Development config
- `src/environments/environment.prod.ts` - Production config
- `.env.example` - Environment variables template
- `firebase.json` - Firebase configuration (created by `firebase init`)
- `firestore.rules` - Security rules (created by `firebase init`)
- `firestore.indexes.json` - Indexes (created by `firebase init`)

## 🔐 Security Rules Setup

1. Go to **Firestore > Rules** in Firebase Console
2. Replace the default rules with content from `firebase-security-rules.txt`
3. Click **Publish**

## ✨ What's Next

Once you complete these steps:
1. Update `src/environments/environment.ts` with your Firebase config
2. Run `npm start` to verify the app builds
3. Move to **Phase 2: Data Migration**

## 🆘 Troubleshooting

### "firebase command not found"
```bash
npm install -g firebase-tools
```

### "Permission denied" in Firestore
- Check security rules are published
- Verify authentication is enabled

### "Cannot find module 'firebase'"
```bash
npm install firebase --save
```

## 📊 Checklist

- [ ] Firebase project created
- [ ] Firestore database enabled
- [ ] Authentication enabled (Email/Password)
- [ ] Firebase config copied to environment files
- [ ] Firebase CLI installed
- [ ] Firebase login completed
- [ ] Firebase init completed
- [ ] Security rules published
- [ ] `npm start` works without errors

## ⏱️ Estimated Time: 30 minutes

Once complete, you're ready for Phase 2: Data Migration!

---

**Status**: Phase 1 - In Progress ✅
**Next**: Phase 2 - Data Migration
