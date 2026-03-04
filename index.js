const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');
const PORT = 5000;

const app = express();
app.use(cors());
app.use(express.json());

// This makes the 'uploads' folder publicly accessible via URL
app.use('/uploads', express.static('uploads'));

// 1. MySQL Connection
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',      // Your MySQL username
    password: 'W7301@jqpr#@!', // Your MySQL password
    database: 'ecowaste_db'
});

db.connect(err => {
    if (err) {
        console.error('Error connecting to MySQL:', err);
        return;
    }
    console.log('Connected to MySQL Database');
});

// 2. Login API Route
app.post('/api/admin-login', (req, res) => {
    const { email, password } = req.body;

    const query = "SELECT * FROM admins WHERE email = ? AND password = ?";
    db.query(query, [email, password], (err, results) => {
        if (err) {
            return res.status(500).json({ message: "Server error" });
        }
        if (results.length > 0) {
            res.status(200).json({ message: "Login successful", admin: results[0] });
        } else {
            res.status(401).json({ message: "Invalid credentials" });
        }
    });
});

// Registration API Route

const saltRounds = 10; // The complexity of the hashing

app.post('/api/register', async (req, res) => {
    const { fullName, email, phone, address, password } = req.body;

    try {
        // 1. Hash the password
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // 2. Save the HASHED password to the database
        const query = "INSERT INTO users (fullName, email, phone, address, password) VALUES (?, ?, ?, ?, ?)";
        
        db.query(query, [fullName, email, phone, address, hashedPassword], (err, result) => {
            if (err) {
                if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ message: "Email already exists!" });
                return res.status(500).json({ message: "Database error" });
            }
            res.status(201).json({ message: "User registered securely!" });
        });
    } catch (error) {
        res.status(500).json({ message: "Error hashing password" });
    }
});

// Add this to your server.js
app.get('/api/admin/users', (req, res) => {
    const query = "SELECT id, fullName, email, phone, address, created_at FROM users";
    
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ message: "Error fetching users" });
        }
        res.status(200).json(results);
    });
});


app.post('/api/user-login', (req, res) => {
    const { email, password } = req.body;
    console.log("Login attempt for:", email); // DEBUG 1

    db.query("SELECT * FROM users WHERE email = ?", [email], async (err, results) => {
        if (err) return res.status(500).send(err);
        
        console.log("User found in DB:", results.length > 0); // DEBUG 2

        if (results.length > 0) {
            const isMatch = await bcrypt.compare(password, results[0].password);
            console.log("Password match result:", isMatch); // DEBUG 3
            
            if (isMatch) {
                res.status(200).json({ success: true, user: results[0] });
            } else {
                res.status(401).json({ success: false, message: "Wrong password" });
            }
        } else {
            res.status(404).json({ success: false, message: "Email not registered" });
        }
    });
});

// Setup image storage
const storage = multer.diskStorage({
    destination: './uploads/',
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// API to receive User Upload
app.post('/api/upload-task', upload.single('image'), (req, res) => {
    const { userId, description } = req.body;
    const imagePath = req.file.path;

    const query = "INSERT INTO tasks (user_id, image_path, description) VALUES (?, ?, ?)";
    db.query(query, [userId, imagePath, description], (err) => {
        if (err) return res.status(500).send(err);
        res.status(200).send("Task Created");
    });
});

// API for Admin to assign Worker
app.put('/api/assign-task', (req, res) => {
    const { taskId, workerId } = req.body;
    const query = "UPDATE tasks SET worker_id = ?, status = 'Assigned' WHERE id = ?";
    
    db.query(query, [workerId, taskId], (err, result) => {
        if (err) return res.status(500).json(err);
        res.status(200).send("Task assigned to worker in DB");
    });
});

// 1. Worker Login
app.post('/api/worker-login', (req, res) => {
    const { email, password } = req.body;
    db.query("SELECT * FROM workers WHERE email = ? AND password = ?", [email, password], (err, result) => {
        if (result.length > 0) res.status(200).json({ worker: result[0] });
        else res.status(401).send("Unauthorized");
    });
});

// 2. Fetch Tasks for Specific Worker
app.get('/api/worker-tasks/:workerId', (req, res) => {
    const query = "SELECT * FROM tasks WHERE worker_id = ?";
    db.query(query, [req.params.workerId], (err, results) => {
        if (err) return res.status(500).send(err);
        res.json(results);
    });
});

// 3. Mark Task as Completed
app.put('/api/complete-task/:taskId', (req, res) => {
    db.query("UPDATE tasks SET status = 'Completed' WHERE id = ?", [req.params.taskId], (err) => {
        if (err) return res.status(500).send(err);
        res.send("Success");
    });
});

app.listen(5000, () => console.log(`Server running on port http://localhost:${PORT}`));