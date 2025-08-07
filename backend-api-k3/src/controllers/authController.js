const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// Simulate database with array (replace with real DB later)
const users = [];

const generateToken = (user) => {
    return jwt.sign({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    }, process.env.JWT_SECRET, {
        expiresIn: '7d'
    });
};

// Register
const registerUser = async (req, res) => {
    const { name, email, password, role } = req.body;

    // Simple validation
    if (!name || !email || !password || !role) {
        return res.status(400).json({ message: 'Please fill all fields' });
    }

    // Check if user exists
    const userExists = users.find(u => u.email === email);
    if (userExists) {
        return res.status(400).json({ message: 'User already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Save user
    const newUser = {
        id: users.length + 1,
        name,
        email,
        password_hash: hashedPassword,
        role
    };

    users.push(newUser);

    res.status(201).json({
        token: generateToken(newUser),
        user: {
            id: newUser.id,
            name: newUser.name,
            email: newUser.email,
            role: newUser.role
        }
    });
};

// Login
const loginUser = async (req, res) => {
    const { email, password } = req.body;

    // Find user
    const user = users.find(u => u.email === email);
    if (!user) {
        return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
        return res.status(400).json({ message: 'Invalid credentials' });
    }

    res.json({
        token: generateToken(user),
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        }
    });
};

// Get current user (protected route)
const getMe = (req, res) => {
    res.json({
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role
    });
};

module.exports = {
    registerUser,
    loginUser,
    getMe
};
