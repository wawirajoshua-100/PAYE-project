// 1. Import the tools we need
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

// 2. Setup the server
const app = express();
app.use(cors()); // Allow HTML to talk to this server
app.use(express.json()); // Allow server to read JSON data

// 3. Connect to the Database
// NOTE: If you set a password for MySQL in XAMPP, put it in 'password' below.
// If you didn't set one, leave it empty string ''.
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'kenya_paye_db'
});

// Check if connection worked
db.connect(err => {
    if (err) {
        console.log('Error connecting to database:');
        console.log(err);
        return;
    }
    console.log('Successfully connected to MySQL Database!');
});

// 4. Create the "Door" for data to enter
// When the HTML sends data here, we save it to MySQL
app.post('/api/save-calculation', (req, res) => {
    console.log('Received data:', req.body); // Log to console for debugging

    const data = req.body;

    const sql = `INSERT INTO payroll_records 
        (employee_name, id_number, month, year, basic_pay, allowances, deductions, paye_tax, nssf, shif, housing_levy, net_income) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const values = [
        data.name,
        data.idNumber,
        data.month,
        data.year,
        data.basicPay,
        data.allowances,
        data.deductions,
        data.paye,
        data.nssf,
        data.shif,
        data.housingLevy,
        data.netIncome
    ];

    // Execute the save command
    db.query(sql, values, (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).json({ success: false, message: 'Database error' });
        }
        console.log('Data saved successfully!');
        res.json({ success: true, message: 'Record saved!' });
    });
});

// 5. Start Server
const PORT = 3000;
// '0.0.0.0' tells the server to accept connections from anywhere on your WiFi
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});