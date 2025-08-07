require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
const authRoutes = require('./src/routes/auth');
app.use('/auth', authRoutes);

// Start server
const PORT = 20000
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
