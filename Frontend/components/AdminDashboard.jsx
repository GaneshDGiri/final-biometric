import React, { useState, useEffect } from 'react';
import axios from 'axios';
import '../src/App.css';

const AdminDashboard = ({ onLogout }) => {
  const [activeTab, setActiveTab] = useState('employees'); // Tab switching
  const [employees, setEmployees] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [historyLogs, setHistoryLogs] = useState([]);
  const [newEmp, setNewEmp] = useState({ name: '', email: '', employeeId: '', password: '' });
  const [showActionModal, setShowActionModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [actionType, setActionType] = useState('');
  const [reason, setReason] = useState('');

  // Attendance Tab
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [loadingAttendance, setLoadingAttendance] = useState(true);

  // Fetch data whenever tab changes
  useEffect(() => {
    if (activeTab === 'employees') fetchEmployees();
    else if (activeTab === 'approvals') fetchPendingRequests();
    else if (activeTab === 'history') fetchHistory();
    else if (activeTab === 'attendance') fetchAttendance();
  }, [activeTab]);

  // --- FETCH FUNCTIONS ---
  const fetchEmployees = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/admin/employees');
      setEmployees(res.data);
    } catch (err) {
      console.error(err);
      alert("Failed to fetch employees");
    }
  };

  const fetchPendingRequests = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/admin/pending-requests');
      setPendingRequests(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/admin/employee-history');
      setHistoryLogs(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAttendance = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/attendance/all');
      setAttendanceRecords(res.data);
      setLoadingAttendance(false);
    } catch (err) {
      console.error(err);
      alert("Failed to fetch attendance logs");
    }
  };

  // --- ADD EMPLOYEE ---
  const handleAddEmployee = async (e) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:5000/api/admin/add-employee', newEmp);
      alert("✅ New Employee Added Successfully!");
      setNewEmp({ name: '', email: '', employeeId: '', password: '' });
      setActiveTab('employees');
    } catch (err) {
      alert("❌ Error: " + (err.response?.data?.message || err.message));
    }
  };

  // --- APPROVE / REJECT ---
  const handleApprove = async (id) => {
    if(!window.confirm("Approve this employee?")) return;
    try {
      await axios.post(`http://localhost:5000/api/admin/approve-user/${id}`);
      alert("User Approved!");
      fetchPendingRequests();
    } catch {
      alert("Approval failed");
    }
  };

  const handleReject = async (id) => {
    if(!window.confirm("Reject this request?")) return;
    try {
      await axios.delete(`http://localhost:5000/api/admin/reject-request/${id}`);
      alert("Request Rejected");
      fetchPendingRequests();
    } catch {
      alert("Action failed");
    }
  };

  // --- DELETE / RESIGN ---
  const openActionModal = (user, type) => {
    setSelectedUser(user);
    setActionType(type);
    setReason('');
    setShowActionModal(true);
  };

  const submitAction = async () => {
    if (!reason.trim()) return alert("Please provide a reason.");
    try {
      const endpoint = actionType === 'delete' 
        ? 'http://localhost:5000/api/admin/delete-employee'
        : 'http://localhost:5000/api/admin/resign-employee';
      
      await axios.post(endpoint, { userId: selectedUser._id, reason, date: new Date().toISOString() });
      alert(`User ${actionType === 'delete' ? 'Deleted' : 'Resigned'} Successfully.`);
      setShowActionModal(false);
      fetchEmployees();
      fetchHistory();
    } catch (err) {
      console.error(err);
      alert("Operation failed");
    }
  };

  // --- ATTENDANCE EDIT ---
  const handleAttendanceEdit = async (recordId, currentStatus, currentMode) => {
    const newStatus = prompt("Enter new Status (Present, Late, Absent, On Leave, Holiday):", currentStatus);
    if (newStatus === null) return;
    const newMode = prompt("Enter Work Mode (Office, Remote):", currentMode);
    if (newMode === null) return;

    try {
      await axios.put('http://localhost:5000/api/attendance/regularize', { recordId, newStatus, newWorkMode: newMode });
      alert("✅ Attendance Updated");
      fetchAttendance();
    } catch {
      alert("❌ Failed to update");
    }
  };

  return (
    <div className="container mt-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="text-danger">🛡️ Admin Dashboard</h2>
        <button className="btn btn-dark" onClick={onLogout}>Logout</button>
      </div>

      {/* Tabs */}
      <ul className="nav nav-pills mb-4 justify-content-center">
        <li className="nav-item">
          <button className={`nav-link ${activeTab==='employees'?'active':''}`} onClick={()=>setActiveTab('employees')}>👥 Employees</button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${activeTab==='add-employee'?'active':''}`} onClick={()=>setActiveTab('add-employee')}>➕ Add Employee</button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${activeTab==='approvals'?'active':''}`} onClick={()=>setActiveTab('approvals')}>⏳ Approvals ({pendingRequests.length})</button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${activeTab==='history'?'active':''}`} onClick={()=>setActiveTab('history')}>📜 History</button>
        </li>
        <li className="nav-item">
          <button className={`nav-link ${activeTab==='attendance'?'active':''}`} onClick={()=>setActiveTab('attendance')}>📝 Attendance</button>
        </li>
      </ul>

      <div className="card p-4 shadow-sm">

        {/* EMPLOYEE LIST */}
        {activeTab==='employees' && (
          <div className="table-responsive">
            <h4>Active Employees</h4>
            <table className="table table-hover">
              <thead className="table-dark"><tr><th>ID</th><th>Name</th><th>Email</th><th>Actions</th></tr></thead>
              <tbody>
                {employees.map(emp=>(
                  <tr key={emp._id}>
                    <td>{emp.employeeId}</td>
                    <td>{emp.name}</td>
                    <td>{emp.email}</td>
                    <td>
                      <button className="btn btn-warning btn-sm me-2" onClick={()=>openActionModal(emp,'resign')}>Resign</button>
                      <button className="btn btn-danger btn-sm" onClick={()=>openActionModal(emp,'delete')}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ADD EMPLOYEE FORM */}
        {activeTab==='add-employee' && (
          <div style={{ maxWidth:'500px', margin:'0 auto' }}>
            <h4 className="text-center mb-4">Register New Employee</h4>
            <form onSubmit={handleAddEmployee}>
              <div className="mb-3">
                <label>Employee ID</label>
                <input type="number" required className="form-control" value={newEmp.employeeId} onChange={e=>setNewEmp({...newEmp, employeeId:e.target.value})}/>
              </div>
              <div className="mb-3">
                <label>Full Name</label>
                <input type="text" required className="form-control" value={newEmp.name} onChange={e=>setNewEmp({...newEmp,name:e.target.value})}/>
              </div>
              <div className="mb-3">
                <label>Email</label>
                <input type="email" required className="form-control" value={newEmp.email} onChange={e=>setNewEmp({...newEmp,email:e.target.value})}/>
              </div>
              <div className="mb-3">
                <label>Password</label>
                <input type="text" required className="form-control" placeholder="e.g. Welcome@123" value={newEmp.password} onChange={e=>setNewEmp({...newEmp,password:e.target.value})}/>
              </div>
              <button className="btn btn-success w-100">Create Account</button>
            </form>
          </div>
        )}

        {/* PENDING APPROVALS */}
        {activeTab==='approvals' && (
          <div className="table-responsive">
            <h4>Pending Employee Approvals</h4>
            <table className="table table-bordered">
              <thead className="table-warning"><tr><th>ID</th><th>Name</th><th>Email</th><th>Face</th><th>Action</th></tr></thead>
              <tbody>
                {pendingRequests.length===0 ? <tr><td colSpan="5" className="text-center">No pending requests</td></tr> :
                  pendingRequests.map(r=>(
                    <tr key={r._id}>
                      <td>{r.employeeId}</td>
                      <td>{r.name}</td>
                      <td>{r.email}</td>
                      <td>{r.faceDescriptor ? "✅ Captured" : "❌ Missing"}</td>
                      <td>
                        <button className="btn btn-success btn-sm me-2" onClick={()=>handleApprove(r._id)}>Approve</button>
                        <button className="btn btn-danger btn-sm" onClick={()=>handleReject(r._id)}>Reject</button>
                      </td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>
        )}

        {/* HISTORY */}
        {activeTab==='history' && (
          <div className="table-responsive">
            <h4>Ex-Employee Records</h4>
            <table className="table table-striped">
              <thead><tr><th>Name</th><th>ID</th><th>Type</th><th>Reason</th><th>Date</th></tr></thead>
              <tbody>
                {historyLogs.map((log,idx)=>(
                  <tr key={idx}>
                    <td>{log.name}</td>
                    <td>{log.employeeId}</td>
                    <td><span className={`badge ${log.type==='Resigned'?'bg-warning text-dark':'bg-danger'}`}>{log.type}</span></td>
                    <td>{log.reason}</td>
                    <td>{new Date(log.date).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ATTENDANCE */}
        {activeTab==='attendance' && (
          loadingAttendance ? <div className="text-center">Loading Attendance...</div> :
          <div className="table-responsive">
            <h4>Employee Attendance</h4>
            <table className="table table-bordered table-hover align-middle">
              <thead className="table-dark">
                <tr>
                  <th>Date</th><th>Employee</th><th>Photos</th><th>Times</th><th>Status</th><th>Work Mode</th><th>Action</th>
                </tr>
              </thead>
              <tbody>
                {attendanceRecords.map(r=>(
                  <tr key={r._id}>
                    <td>{r.date}</td>
                    <td><strong>{r.userId?.name}</strong><br/><small>{r.userId?.employeeId}</small></td>
                    <td className="d-flex gap-2">
                      {r.clockInImage ? <img src={r.clockInImage} alt="In" style={{width:'50px',height:'50px',borderRadius:'5px',objectFit:'cover',border:'2px solid green'}}/> : <small>No In</small>}
                      {r.clockOutImage ? <img src={r.clockOutImage} alt="Out" style={{width:'50px',height:'50px',borderRadius:'5px',objectFit:'cover',border:'2px solid red'}}/> : <small>No Out</small>}
                    </td>
                    <td>In: <span className="text-success">{r.clockInTime ? new Date(r.clockInTime).toLocaleTimeString():'-'}</span><br/>
                        Out: <span className="text-danger">{r.clockOutTime ? new Date(r.clockOutTime).toLocaleTimeString():'-'}</span></td>
                    <td><span className={`badge ${r.status==='Present'?'bg-success':r.status==='Late'?'bg-warning text-dark':'bg-danger'}`}>{r.status}</span></td>
                    <td><span className={`badge ${r.workMode==='Office'?'bg-primary':'bg-info text-dark'}`}>{r.workMode}</span></td>
                    <td><button className="btn btn-sm btn-outline-primary" onClick={()=>handleAttendanceEdit(r._id,r.status,r.workMode)}>✏️ Edit</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </div>

      {/* ACTION MODAL */}
      {showActionModal && (
        <div style={modalStyle}>
          <div className="card p-4" style={{width:'400px'}}>
            <h4>{actionType==='delete'?'Terminate':'Resign'} Employee</h4>
            <p><strong>{selectedUser?.name}</strong> (ID: {selectedUser?.employeeId})</p>
            <div className="mb-3">
              <label>Reason / Notes</label>
              <textarea className="form-control" rows="3" value={reason} onChange={e=>setReason(e.target.value)}></textarea>
            </div>
            <div className="d-flex justify-content-end gap-2">
              <button className="btn btn-secondary" onClick={()=>setShowActionModal(false)}>Cancel</button>
              <button className={`btn ${actionType==='delete'?'btn-danger':'btn-warning'}`} onClick={submitAction}>Confirm {actionType==='delete'?'Delete':'Resign'}</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

const modalStyle = {
  position:'fixed', top:0, left:0, width:'100%', height:'100%',
  backgroundColor:'rgba(0,0,0,0.5)', display:'flex', justifyContent:'center', alignItems:'center', zIndex:1000
};

export default AdminDashboard;
