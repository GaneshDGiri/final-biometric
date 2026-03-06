import React, { useState, useEffect } from 'react';
import axios from 'axios';
import '../src/App.css';

const UserDashboard = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState('attendance'); // Defaulting to attendance to see the calendar immediately
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  
  // Profile State
  const [formData, setFormData] = useState({ name: user.name || '', email: user.email || '', certifications: user.certifications || [] });
  const [resumeBase64, setResumeBase64] = useState(user.resume || '');
  const [newCert, setNewCert] = useState({ title: '', issuer: '', year: '' });

  // Regularization State
  const [regData, setRegData] = useState({ date: '', requestedStatus: 'Present', requestedWorkMode: 'Office', reason: '' });

  // Calendar State
  const today = new Date();
  const [currentMonth, setCurrentMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  useEffect(() => {
    if (activeTab === 'attendance') {
      fetchMyAttendance();
    }
  }, [activeTab]);

  const fetchMyAttendance = async () => {
    try {
      const res = await axios.get(`http://localhost:5000/api/attendance/user/${user._id}`);
      setAttendanceLogs(res.data);
    } catch (err) {
      console.error("Error fetching attendance", err);
    }
  };

  // --- PROFILE HANDLERS ---
  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });
  
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5000000) return alert("File size must be under 5MB");
      const reader = new FileReader();
      reader.onloadend = () => setResumeBase64(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const addCertification = () => {
    if (!newCert.title || !newCert.issuer) return alert("Please fill title and issuer");
    setFormData({ ...formData, certifications: [...formData.certifications, newCert] });
    setNewCert({ title: '', issuer: '', year: '' });
  };

  const removeCertification = (index) => {
    const updatedCerts = formData.certifications.filter((_, i) => i !== index);
    setFormData({ ...formData, certifications: updatedCerts });
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      const payload = { userId: user._id, name: formData.name, email: formData.email, resume: resumeBase64, certifications: formData.certifications };
      const res = await axios.put('http://localhost:5000/api/user/update-profile', payload);
      alert(res.data.message);
    } catch (err) { alert("❌ Error: " + (err.response?.data?.message || "Failed to update profile")); }
  };

  // --- REGULARIZATION HANDLER ---
  const handleRegularizeSubmit = async (e) => {
    e.preventDefault();
    if (!regData.date || !regData.reason) return alert("Date and Reason are required.");

    try {
      const payload = { ...regData, userId: user._id };
      const res = await axios.post('http://localhost:5000/api/attendance/request-regularization', payload);
      alert(res.data.message);
      setRegData({ date: '', requestedStatus: 'Present', requestedWorkMode: 'Office', reason: '' }); 
      fetchMyAttendance(); 
    } catch (err) {
      alert("Error submitting request.");
    }
  };

  // --- CALENDAR LOGIC ---
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

  const prevMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  const nextMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));

  // Map logs to a dictionary for easy calendar lookup by YYYY-MM-DD
  const attendanceMap = {};
  attendanceLogs.forEach(log => {
    attendanceMap[log.date] = log;
  });

  const renderCalendarGrid = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    const grid = [];

    // Empty slots before the 1st of the month
    for (let i = 0; i < firstDay; i++) {
      grid.push(<div key={`empty-${i}`} className="p-2 border bg-light" style={{ opacity: 0.5 }}></div>);
    }

    // Days of the month
    for (let d = 1; d <= daysInMonth; d++) {
      // Format as YYYY-MM-DD to match database
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const log = attendanceMap[dateStr];
      const isWeekend = new Date(year, month, d).getDay() === 0 || new Date(year, month, d).getDay() === 6;

      let cellClass = "p-2 border text-center d-flex flex-column justify-content-center rounded m-1 ";
      let statusText = "";

      if (log) {
        if (log.pendingRegularization) {
          cellClass += "bg-warning text-dark"; // Pending
          statusText = "Pending HR";
        } else if (log.status === 'Present') {
          cellClass += "cal-present"; // Uses App.css
          statusText = log.clockInTime ? new Date(log.clockInTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Present';
        } else if (log.status === 'Absent') {
          cellClass += "bg-danger text-white"; // Absent
          statusText = "Absent";
        } else {
          cellClass += "cal-late"; // Late, Half-Day, etc.
          statusText = log.status;
        }
      } else if (isWeekend) {
        cellClass += "cal-holiday"; // Uses App.css
        statusText = "Weekend";
      } else {
        cellClass += "bg-white text-dark"; // Future/No data
      }

      // If the user clicks a day, auto-fill the regularization form date
      const handleDayClick = () => {
        setRegData({ ...regData, date: dateStr });
      };

      grid.push(
        <div key={d} className={cellClass} style={{ height: '80px', cursor: 'pointer', transition: '0.2s' }} onClick={handleDayClick} title="Click to regularize this date">
          <strong>{d}</strong>
          <small style={{ fontSize: '0.75rem', fontWeight: '500', marginTop: '4px' }}>{statusText}</small>
        </div>
      );
    }
    return grid;
  };

  return (
    <div className="container mt-4">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2>Welcome, {user.name} 👋</h2>
        <button className="btn btn-danger" onClick={onLogout}>Logout</button>
      </div>

      {/* Navigation Tabs */}
      <ul className="nav nav-pills mb-4">
        <li className="nav-item">
          <button className={`nav-link ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')}>👤 My Profile</button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${activeTab === 'attendance' ? 'active' : ''}`} onClick={() => setActiveTab('attendance')}>📅 My Attendance & Regularization</button>
        </li>
      </ul>

      {/* --- PROFILE TAB --- */}
      {activeTab === 'profile' && (
        <div className="card text-start shadow-sm mx-0" style={{ maxWidth: '100%' }}>
          <h4 className="mb-4">Update Personal Information</h4>
          <form onSubmit={handleUpdateProfile}>
            <div className="row mb-3">
              <div className="col-md-6"><label>Full Name</label><input type="text" name="name" className="form-control" value={formData.name} onChange={handleChange} required /></div>
              <div className="col-md-6"><label>Email Address</label><input type="email" name="email" className="form-control" value={formData.email} onChange={handleChange} required /></div>
            </div>
            <hr className="my-4" />
            <h5 className="mb-3">📄 Resume / CV</h5>
            <div className="mb-4">
              <input type="file" className="form-control mb-2" accept=".pdf,.doc,.docx" onChange={handleFileUpload} />
              {resumeBase64 && <div className="alert alert-success py-2">✅ Resume attached. <a href={resumeBase64} download="My_Resume" className="alert-link">Preview/Download</a></div>}
            </div>
            <hr className="my-4" />
            <h5 className="mb-3">🏆 Certifications</h5>
            {formData.certifications.length > 0 && (
              <ul className="list-group mb-3">
                {formData.certifications.map((cert, index) => (
                  <li key={index} className="list-group-item d-flex justify-content-between align-items-center">
                    <div><strong>{cert.title}</strong> — {cert.issuer} ({cert.year})</div>
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => removeCertification(index)}>Remove</button>
                  </li>
                ))}
              </ul>
            )}
            <div className="row g-2 mb-4 p-3 bg-light rounded border">
              <div className="col-md-4"><input type="text" className="form-control" placeholder="Course Name" value={newCert.title} onChange={e => setNewCert({...newCert, title: e.target.value})} /></div>
              <div className="col-md-4"><input type="text" className="form-control" placeholder="Issuer" value={newCert.issuer} onChange={e => setNewCert({...newCert, issuer: e.target.value})} /></div>
              <div className="col-md-2"><input type="text" className="form-control" placeholder="Year" value={newCert.year} onChange={e => setNewCert({...newCert, year: e.target.value})} /></div>
              <div className="col-md-2 d-grid"><button type="button" className="btn btn-secondary" onClick={addCertification}>Add</button></div>
            </div>
            <button type="submit" className="btn btn-primary btn-lg w-100 mt-2">Save Profile Changes</button>
          </form>
        </div>
      )}

      {/* --- ATTENDANCE TAB (Now with Calendar) --- */}
      {activeTab === 'attendance' && (
        <>
          {/* Monthly Calendar View */}
          <div className="card shadow-sm mx-0 mb-4" style={{ maxWidth: '100%' }}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h4 className="mb-0">Attendance Calendar</h4>
              <div className="d-flex align-items-center gap-3">
                <button className="btn btn-outline-secondary btn-sm" onClick={prevMonth}>&lt; Prev</button>
                <strong style={{ fontSize: '1.2rem' }}>
                  {currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
                </strong>
                <button className="btn btn-outline-secondary btn-sm" onClick={nextMonth}>Next &gt;</button>
              </div>
            </div>

            {/* Days of Week Header */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '5px', textAlign: 'center', fontWeight: 'bold', marginBottom: '10px' }}>
              {daysOfWeek.map(day => <div key={day} className="text-muted">{day}</div>)}
            </div>

            {/* Calendar Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
              {renderCalendarGrid()}
            </div>
            <div className="text-muted mt-3 text-start"><small><em>* Tip: Click on any date block to quickly apply for regularization.</em></small></div>
          </div>

          {/* Lower Section: Form and Table side-by-side */}
          <div className="row">
            
            {/* Apply Regularization Form */}
            <div className="col-md-4 mb-4">
               <div className="card shadow-sm text-start" style={{ maxWidth: '100%' }}>
                  <h5 className="mb-3">Apply Regularization</h5>
                  <form onSubmit={handleRegularizeSubmit}>
                    <div className="mb-3">
                      <label>Select Date</label>
                      <input type="date" className="form-control" required 
                        value={regData.date} onChange={e => setRegData({...regData, date: e.target.value})} />
                    </div>
                    <div className="mb-3">
                      <label>Requested Status</label>
                      <select className="form-control" value={regData.requestedStatus} onChange={e => setRegData({...regData, requestedStatus: e.target.value})}>
                        <option value="Present">Present</option>
                        <option value="Half-Day">Half-Day</option>
                        <option value="Leave">Leave</option>
                      </select>
                    </div>
                    <div className="mb-3">
                      <label>Requested Work Mode</label>
                      <select className="form-control" value={regData.requestedWorkMode} onChange={e => setRegData({...regData, requestedWorkMode: e.target.value})}>
                        <option value="Office">Office</option>
                        <option value="Remote">Remote</option>
                      </select>
                    </div>
                    <div className="mb-3">
                      <label>Reason</label>
                      <textarea className="form-control" rows="2" required placeholder="Forgot to punch in, system error, etc."
                        value={regData.reason} onChange={e => setRegData({...regData, reason: e.target.value})}></textarea>
                    </div>
                    <button type="submit" className="btn btn-warning w-100">Submit Request to HR</button>
                  </form>
               </div>
            </div>

            {/* Attendance History Table */}
            <div className="col-md-8">
              <div className="card shadow-sm mx-0" style={{ maxWidth: '100%' }}>
                <h4 className="mb-3 text-start">My Attendance History</h4>
                <div className="table-responsive" style={{ maxHeight: '450px', overflowY: 'auto' }}>
                  <table className="table table-striped text-start">
                    <thead style={{ position: 'sticky', top: 0, backgroundColor: 'white', zIndex: 1 }}>
                      <tr><th>Date</th><th>Clock In</th><th>Clock Out</th><th>Status</th><th>Work Mode</th></tr>
                    </thead>
                    <tbody>
                      {attendanceLogs.length === 0 ? <tr><td colSpan="5" className="text-center">No logs found</td></tr> :
                        attendanceLogs.map((log, idx) => (
                          <tr key={idx}>
                            <td>{log.date}</td>
                            <td>{log.clockInTime ? new Date(log.clockInTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '--:--'}</td>
                            <td>{log.clockOutTime ? new Date(log.clockOutTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '--:--'}</td>
                            <td>
                              {log.pendingRegularization ? (
                                 <span className="badge bg-warning text-dark">Pending HR</span>
                              ) : (
                                 <span className={`badge ${log.status === 'Present' ? 'bg-success' : 'bg-danger'}`}>{log.status}</span>
                              )}
                            </td>
                            <td>{log.workMode}</td>
                          </tr>
                        ))
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default UserDashboard;