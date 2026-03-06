const mongoose = require('mongoose');

const AttendanceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true }, // Format: YYYY-MM-DD
  clockInTime: Date,
  clockOutTime: Date,
  clockInImage: String,
  clockOutImage: String,
  
  status: { type: String, default: 'Present' }, // Present, Absent, Late, Half-Day
  workMode: { type: String, default: 'Office' }, // Office, Remote
  
  location: {
    lat: Number,
    lng: Number
  },

  // --- REGULARIZATION FIELDS ---
  pendingRegularization: { type: Boolean, default: false },
  requestedStatus: String,
  requestedWorkMode: String,
  regularizationReason: String
});

module.exports = mongoose.model('Attendance', AttendanceSchema);