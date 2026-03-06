const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bodyParser = require('body-parser');

// Import Models
const User = require('./models/User');
const Attendance = require('./models/Attendance');
const EmployeeHistory = require('./models/EmployeeHistory');

const app = express();

// --- MIDDLEWARE ---
app.use(cors());
// Increased limit to 50mb to handle Base64 webcam images and resume uploads
app.use(bodyParser.json({ limit: '50mb' })); 
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

// --- DATABASE CONNECTION ---
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/attendance_db'; 

mongoose.connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB Connected"))
  .catch(err => console.error("❌ MongoDB Error:", err));


// ================= AUTH & REGISTRATION ROUTES ================= //

// 1. REGISTER / ENROLL (Smart Logic with Secret Code Bypass)
app.post('/api/register-request', async (req, res) => {
  try {
    const { name, email, employeeId, password, faceDescriptor, profilePicture, secretCode } = req.body;
    let existingUser = await User.findOne({ employeeId });

    // Check if the secret code matches for instant approval
    const isDirectApproval = secretCode === 'Pass@123';
    const initialStatus = isDirectApproval ? 'active' : 'pending';

    if (existingUser) {
      // Existing User: Update data and AUTO-ACTIVATE
      existingUser.name = name;
      existingUser.email = email;
      existingUser.password = password; 
      existingUser.faceDescriptor = faceDescriptor || [];
      existingUser.profilePicture = profilePicture;
      existingUser.status = 'active'; 
      await existingUser.save();
      return res.json({ message: `Account (${employeeId}) Activated!`, user: existingUser });
    }

    // New User: Create request with dynamic status based on secret code
    const newUser = new User({
      name, email, employeeId, password, 
      faceDescriptor: faceDescriptor || [], 
      profilePicture,
      status: initialStatus, 
      role: 'employee'
    });
    await newUser.save();
    
    const responseMessage = isDirectApproval 
      ? "Registration Successful! Account auto-approved via Secret Code." 
      : "Request Sent to HR for Approval";
      
    res.json({ message: responseMessage, user: newUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Registration Request Failed" });
  }
});

// 2. LOGIN
app.post('/api/login', async (req, res) => {
  try {
    const { email, employeeId, password } = req.body;
    const query = email ? { email } : { employeeId };
    const user = await User.findOne(query);

    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.status === 'pending') return res.status(403).json({ message: "Account pending HR approval." });
    if (user.status !== 'active') return res.status(403).json({ message: "Account is inactive." });
    if (user.password !== password) return res.status(400).json({ message: "Invalid credentials" });

    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ message: "Server Error" });
  }
});


// ================= EMPLOYEE PORTAL ROUTES ================= //

// EMPLOYEE: UPDATE PROFILE (Resume, Certifications, Info)
app.put('/api/user/update-profile', async (req, res) => {
  try {
    const { userId, name, email, resume, certifications } = req.body;
    
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    // Update fields if they are provided
    if (name) user.name = name;
    if (email) user.email = email;
    if (resume !== undefined) user.resume = resume; // Base64 string
    if (certifications) user.certifications = certifications; // Array of objects

    await user.save();
    
    // Return updated user (excluding password for security)
    const updatedUser = { ...user._doc };
    delete updatedUser.password;
    
    res.json({ message: "Profile updated successfully!", user: updatedUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update profile" });
  }
});


// ================= ADMIN / HR DASHBOARD ROUTES ================= //

// GET ACTIVE EMPLOYEES
app.get('/api/admin/employees', async (req, res) => {
    try {
        const employees = await User.find({ status: 'active', role: 'employee' });
        res.json(employees);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ADD NEW EMPLOYEE MANUALLY
app.post('/api/admin/add-employee', async (req, res) => {
    try {
        const { name, email, employeeId, password } = req.body;
        const newUser = new User({ name, email, employeeId, password, status: 'active', role: 'employee' });
        await newUser.save();
        res.json({ message: "Employee Created Successfully" });
    } catch (err) { res.status(400).json({ message: "Error adding employee" }); }
});


// ---------------------------------------------------------
// SECTION 1: REGISTRATION APPROVALS
// ---------------------------------------------------------

// HR: GET PENDING REGISTRATION REQUESTS
app.get('/api/admin/pending-requests', async (req, res) => {
  try {
    const pendingUsers = await User.find({ status: 'pending' });
    res.json(pendingUsers);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch pending requests" });
  }
});

// HR: APPROVE REGISTRATION
app.post('/api/admin/approve-user/:id', async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { status: 'active' }, { new: true });
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json({ message: "User approved successfully", user });
  } catch (err) {
    res.status(500).json({ message: "Approval failed" });
  }
});

// HR: REJECT REGISTRATION (Delete Request)
app.delete('/api/admin/reject-request/:id', async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json({ message: "User request rejected and deleted" });
  } catch (err) {
    res.status(500).json({ message: "Rejection failed" });
  }
});


// ---------------------------------------------------------
// SECTION 2: ATTENDANCE APPROVALS (REGULARIZATION)
// ---------------------------------------------------------

// HR: GET PENDING ATTENDANCE REQUESTS
app.get('/api/admin/pending-attendance-requests', async (req, res) => {
  try {
    const requests = await Attendance.find({ pendingRegularization: true })
        .populate('userId', 'name employeeId email');
    res.json(requests);
  } catch (err) { 
    res.status(500).json({ message: "Failed to fetch attendance requests" }); 
  }
});

// HR: APPROVE ATTENDANCE REQUEST
app.put('/api/admin/approve-attendance-request/:id', async (req, res) => {
  try {
    const record = await Attendance.findById(req.params.id);
    if (!record) return res.status(404).json({ message: "Record not found" });

    // Apply the requested changes and remove the pending flag
    record.status = record.requestedStatus || record.status;
    record.workMode = record.requestedWorkMode || record.workMode;
    record.pendingRegularization = false;
    
    await record.save();
    res.json({ message: "Attendance request approved." });
  } catch (err) { 
    res.status(500).json({ message: "Approval failed" }); 
  }
});

// HR: REJECT ATTENDANCE REQUEST
app.put('/api/admin/reject-attendance-request/:id', async (req, res) => {
  try {
    // Just remove the pending flag without applying the requested changes
    await Attendance.findByIdAndUpdate(req.params.id, { pendingRegularization: false });
    res.json({ message: "Attendance request rejected." });
  } catch (err) { 
    res.status(500).json({ message: "Rejection failed" }); 
  }
});


// ---------------------------------------------------------
// EMPLOYEE HISTORY / OFFBOARDING
// ---------------------------------------------------------

// GET EMPLOYEE HISTORY
app.get('/api/admin/employee-history', async (req, res) => {
  try {
    const history = await EmployeeHistory.find().sort({ date: -1 });
    res.json(history);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch history" });
  }
});

// RESIGN EMPLOYEE
app.post('/api/admin/resign-employee', async (req, res) => {
  try {
    const { userId, reason, date } = req.body;
    const user = await User.findByIdAndUpdate(userId, { status: 'resigned' });
    if (!user) return res.status(404).json({ message: "User not found" });

    const historyLog = new EmployeeHistory({
      userId: user._id, name: user.name, employeeId: user.employeeId, email: user.email,
      type: 'Resigned', reason, date
    });
    await historyLog.save();

    res.json({ message: "Employee marked as resigned." });
  } catch (err) {
    res.status(500).json({ message: "Failed to process resignation" });
  }
});

// DELETE/TERMINATE EMPLOYEE
app.post('/api/admin/delete-employee', async (req, res) => {
  try {
    const { userId, reason, date } = req.body;
    const user = await User.findByIdAndDelete(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const historyLog = new EmployeeHistory({
      userId: user._id, name: user.name, employeeId: user.employeeId, email: user.email,
      type: 'Terminated', reason, date
    });
    await historyLog.save();

    res.json({ message: "Employee terminated and deleted." });
  } catch (err) {
    res.status(500).json({ message: "Failed to terminate employee" });
  }
});


// ================= ATTENDANCE CORE ROUTES ================= //

// GET ALL ATTENDANCE LOGS (For Admin)
app.get('/api/attendance/all', async (req, res) => {
  try {
    const records = await Attendance.find()
      .populate('userId', 'name employeeId email') 
      .sort({ date: -1 });
    res.json(records);
  } catch (err) {
    res.status(500).json({ message: "Fetch Failed" });
  }
});

// GET SPECIFIC USER'S ATTENDANCE (For Employee Dashboard)
app.get('/api/attendance/user/:userId', async (req, res) => {
  try {
    const records = await Attendance.find({ userId: req.params.userId }).sort({ date: -1 });
    res.json(records);
  } catch (err) {
    res.status(500).json({ message: "Fetch Failed" });
  }
});

// MARK ATTENDANCE (Clock In/Out)
app.post('/api/attendance', async (req, res) => {
  const { userId, type, lat, lng, image } = req.body;
  const today = new Date().toISOString().split('T')[0];
  const now = new Date();

  try {
    let record = await Attendance.findOne({ userId, date: today });

    if (type === 'clock-in') {
      if (record) return res.status(400).json({ message: "Already clocked in." });
      const workMode = (lat && lng) ? 'Office' : 'Remote'; 
      record = new Attendance({ 
        userId, date: today, clockInTime: now, clockInImage: image, 
        status: 'Present', workMode, location: { lat, lng } 
      });
      await record.save();
      res.json({ message: "Clocked In Successfully" });
    } else if (type === 'clock-out') {
      if (!record) return res.status(400).json({ message: "Clock in first." });
      record.clockOutTime = now;
      record.clockOutImage = image; 
      await record.save();
      res.json({ message: "Clocked Out Successfully" });
    }
  } catch (err) { res.status(500).json({ message: "Attendance Error" }); }
});

// EMPLOYEE: REQUEST ATTENDANCE REGULARIZATION (By Date)
app.post('/api/attendance/request-regularization', async (req, res) => {
  const { userId, date, requestedStatus, requestedWorkMode, reason } = req.body;
  
  try {
    // Look for an existing record on that date
    let record = await Attendance.findOne({ userId, date });

    // If no record exists (they forgot to clock in), create a placeholder for the request
    if (!record) {
      record = new Attendance({
        userId, date, status: 'Absent', workMode: 'Remote'
      });
    }

    // Apply the regularization request flags
    record.pendingRegularization = true;
    record.requestedStatus = requestedStatus;
    record.requestedWorkMode = requestedWorkMode;
    record.regularizationReason = reason;

    await record.save();
    res.json({ message: "Regularization request sent to HR for approval." });
  } catch (err) { 
    res.status(500).json({ message: "Failed to submit request." }); 
  }
});

// HR: DIRECTLY EDIT ATTENDANCE (Admin Override)
app.put('/api/attendance/regularize', async (req, res) => {
    const { recordId, newStatus, newWorkMode } = req.body;
    try {
      await Attendance.findByIdAndUpdate(recordId, { status: newStatus, workMode: newWorkMode, pendingRegularization: false });
      res.json({ message: "Attendance Updated" });
    } catch (err) { res.status(500).json({ message: "Update Failed" }); }
});

// Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));