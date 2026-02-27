const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = 3000;

// --- Middleware ---
app.use(cors());
app.use(express.json());

// --- MongoDB Connection ---
const mongoURI = 'mongodb://localhost:27017/auctionDB';
mongoose.connect(mongoURI)
  .then(() => {
    console.log('MongoDB Connected to auctionDB...');
    createDefaultAdmin();
  })
  .catch(err => console.error('Could not connect to MongoDB', err));

// --- Mongoose Schema and Model ---
// [UPDATED] - Added bio, profilePictureUrl, and notificationPreferences to the user schema
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  status: { type: String, default: 'active' },
  bio: { type: String, default: '' },
  profilePictureUrl: { type: String, default: 'https://placehold.co/100x100/334155/E2E8F0?text=Avatar' },
  notificationPreferences: {
    outbid: { type: Boolean, default: true },
    endingSoon: { type: Boolean, default: true },
    newsletter: { type: Boolean, default: false }
  }
});
const User = mongoose.model('User', userSchema, 'users');

const adminSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
});
const Admin = mongoose.model('Admin', adminSchema, 'admins');

const winnerSchema = new mongoose.Schema({
  itemId: { type: String, required: true },
  itemName: { type: String, required: true },
  winningBid: { type: Number, required: true },
  winnerId: { type: String, required: true },
  auctionEndTime: { type: Date, required: true },
  timestamp: { type: Date, default: Date.now }
});
const Winner = mongoose.model('Winner', winnerSchema, 'winners');

// --- Function to create a default admin ---
async function createDefaultAdmin() {
  try {
    const adminCount = await Admin.countDocuments();
    if (adminCount === 0) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('password123', salt);
      const defaultAdmin = new Admin({
        name: 'Default Admin',
        email: 'admin@test.com',
        password: hashedPassword
      });
      await defaultAdmin.save();
      console.log('Default admin created.');
    }
  } catch (error) {
    console.error('Error creating default admin:', error);
  }
}


// ===============================================
// --- Authentication Middleware (Auth Middleware) ---
// ===============================================
const auth = (req, res, next) => {
  // Get token from header
  const authHeader = req.header('Authorization');
  if (!authHeader) {
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }

  try {
    // Token format is "Bearer <token>", so we split and take the second part
    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ msg: 'Token format is incorrect, authorization denied' });
    }

    const decoded = jwt.verify(token, 'your_jwt_secret_key');
    req.user = decoded.user;
    next();
  } catch (err) {
    res.status(401).json({ msg: 'Token is not valid' });
  }
};


// ===============================================
// --- API Routes ---
// ===============================================

// --- Users Routes ---
app.get('/api/users', async (req, res) => {
    try {
        const users = await User.find().select('-password');
        res.json(users);
    } catch (err) {
        console.error('ERROR fetching users:', err);
        res.status(500).send('Server Error');
    }
});

app.post('/api/users', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({ msg: 'User already exists' });
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    user = new User({ name, email, password: hashedPassword });
    await user.save();
    const userResponse = user.toObject();
    delete userResponse.password;
    res.status(201).json({ msg: 'User created successfully', user: userResponse });
  } catch (err) {
    console.error('ERROR in /api/users:', err);
    res.status(500).send('Server Error');
  }
});

app.post('/api/users/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }

    const payload = {
      user: { id: user.id },
    };

    jwt.sign(
      payload,
      'your_jwt_secret_key',
      { expiresIn: '5h' },
      (err, token) => {
        if (err) throw err;
        const userResponse = user.toObject();
        delete userResponse.password;
        res.json({ token, user: userResponse });
      }
    );
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// --- [NEW] Route to get the logged-in user's profile ---
app.get('/api/users/me', auth, async (req, res) => {
  try {
    // req.user.id is available from the 'auth' middleware
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    res.json(user);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});


// --- [NEW] Route to update the user's own profile ---
app.put('/api/users/profile', auth, async (req, res) => {
  try {
    const { name, bio } = req.body;
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    user.name = name || user.name;
    user.bio = bio !== undefined ? bio : user.bio;
    
    if (req.body.profilePictureUrl) {
      user.profilePictureUrl = req.body.profilePictureUrl;
    }

    const updatedUser = await user.save();
    const userResponse = updatedUser.toObject();
    delete userResponse.password;

    res.json(userResponse);
  } catch (err) {
    console.error('ERROR updating user profile:', err);
    res.status(500).send('Server Error');
  }
});

// --- [NEW] Route to update notification preferences ---
app.put('/api/users/notifications', auth, async (req, res) => {
  try {
    const { outbid, endingSoon, newsletter } = req.body;
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    user.notificationPreferences = {
      outbid: Boolean(outbid),
      endingSoon: Boolean(endingSoon),
      newsletter: Boolean(newsletter)
    };

    await user.save();
    res.json({ msg: 'Notification preferences updated.', preferences: user.notificationPreferences });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});


// --- Route to change password ---
app.put('/api/users/change-password', auth, async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ msg: 'Please provide current and new passwords.' });
  }

  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ msg: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ msg: 'Incorrect current password.' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);

    await user.save();

    res.json({ msg: 'Password updated successfully.' });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// This route is for admins to update any user from the admin panel
app.put('/api/users/:id', async (req, res) => {
    try {
        const { name, email } = req.body;
        const updatedUser = await User.findByIdAndUpdate(
            req.params.id,
            { name, email },
            { new: true }
        ).select('-password');

        if (!updatedUser) {
            return res.status(404).json({ msg: 'User not found' });
        }
        res.json(updatedUser);
    } catch (err) {
        console.error('ERROR updating user:', err);
        res.status(500).send('Server Error');
    }
});

app.delete('/api/users/:id', async (req, res) => {
    try {
        const user = await User.findByIdAndDelete(req.params.id);
        if (!user) {
            return res.status(404).json({ msg: 'User not found' });
        }
        res.json({ msg: 'User deleted successfully' });
    } catch (err) {
        console.error('ERROR deleting user:', err);
        res.status(500).send('Server Error');
    }
});


// --- Admin Routes ---
app.post('/api/admins/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    let admin = await Admin.findOne({ email });
    if (admin) {
      return res.status(400).json({ msg: 'Admin already exists' });
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    admin = new Admin({ name, email, password: hashedPassword });
    await admin.save();
    res.status(201).json({ msg: 'Admin registered successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

app.post('/api/admins/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const admin = await Admin.findOne({ email });
    if (!admin) {
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }
    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }
    res.json({ msg: 'Login successful' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// --- Winner Routes ---
app.post('/api/winners', async (req, res) => {
  try {
    const { itemId, itemName, winningBid, winnerId, auctionEndTime } = req.body;
    const newWinner = new Winner({ itemId, itemName, winningBid, winnerId, auctionEndTime });
    await newWinner.save();
    res.status(201).json({ msg: 'Winner saved successfully', winner: newWinner });
  } catch (err) {
    console.error('ERROR in /api/winners:', err);
    res.status(500).send('Server Error');
  }
});

// --- Start the server ---
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});