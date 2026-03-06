import React, { useState, useRef } from 'react';
import axios from 'axios';
import '../src/App.css';

const Register = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    employeeId: '',
    password: '',
    secretCode: ''
  });
  
  const [profilePicture, setProfilePicture] = useState(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  // Handle standard input changes
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Start the webcam
  const startCamera = async () => {
    setIsCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      alert("Please allow camera permissions to capture your profile picture.");
    }
  };

  // Capture the image from the video feed
  const captureImage = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas) {
      const context = canvas.getContext('2d');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      // Convert to Base64
      const imageDataUrl = canvas.toDataURL('image/jpeg');
      setProfilePicture(imageDataUrl);
      
      // Stop the camera stream
      const stream = video.srcObject;
      const tracks = stream.getTracks();
      tracks.forEach(track => track.stop());
      setIsCameraOpen(false);
    }
  };

  // Submit the form
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!profilePicture) {
      return alert("Please capture your profile picture for biometric attendance.");
    }

    try {
      // Note: We are sending an empty array for faceDescriptor for now. 
      // You can integrate face-api.js or a similar library here to generate the 128-float array from the profilePicture.
      const payload = {
        ...formData,
        profilePicture,
        faceDescriptor: [] 
      };

      const res = await axios.post('http://localhost:5000/api/register-request', payload);
      alert(res.data.message);
      
      // Reset form on success
      setFormData({ name: '', email: '', employeeId: '', password: '', secretCode: '' });
      setProfilePicture(null);
    } catch (err) {
      alert("❌ Error: " + (err.response?.data?.message || "Registration failed"));
    }
  };

  return (
    <div className="container mt-5" style={{ maxWidth: '600px' }}>
      <div className="card shadow p-4">
        <h2 className="text-center mb-4">Employee Registration</h2>
        
        <form onSubmit={handleSubmit}>
          {/* Basic Info */}
          <div className="mb-3">
            <label>Full Name</label>
            <input type="text" name="name" className="form-control" required value={formData.name} onChange={handleChange} />
          </div>
          
          <div className="mb-3">
            <label>Email</label>
            <input type="email" name="email" className="form-control" required value={formData.email} onChange={handleChange} />
          </div>
          
          <div className="mb-3">
            <label>Employee ID</label>
            <input type="number" name="employeeId" className="form-control" required value={formData.employeeId} onChange={handleChange} />
          </div>

          <div className="mb-3">
            <label>Password</label>
            <input type="password" name="password" className="form-control" required value={formData.password} onChange={handleChange} />
          </div>

          {/* Secret Code (Optional) */}
          <div className="mb-4">
            <label>Secret Code (Optional - For Direct Approval)</label>
            <input type="password" name="secretCode" className="form-control" placeholder="Enter code to bypass HR" value={formData.secretCode} onChange={handleChange} />
          </div>

          {/* Biometric Capture */}
          <div className="mb-4 text-center">
            <h5>Biometric Face Capture</h5>
            
            {!isCameraOpen && !profilePicture && (
              <button type="button" className="btn btn-info w-100" onClick={startCamera}>
                📷 Open Camera
              </button>
            )}

            {isCameraOpen && (
              <div className="mt-3">
                <video ref={videoRef} autoPlay playsInline style={{ width: '100%', borderRadius: '8px' }}></video>
                <button type="button" className="btn btn-success mt-2 w-100" onClick={captureImage}>
                  📸 Click Image
                </button>
              </div>
            )}

            {profilePicture && (
              <div className="mt-3">
                <img src={profilePicture} alt="Captured Face" style={{ width: '100%', borderRadius: '8px', maxHeight: '300px', objectFit: 'cover' }} />
                <button type="button" className="btn btn-warning mt-2 w-100" onClick={() => setProfilePicture(null)}>
                  🔄 Retake Image
                </button>
              </div>
            )}
            
            {/* Hidden canvas for processing */}
            <canvas ref={canvasRef} style={{ display: 'none' }}></canvas>
          </div>

          <button type="submit" className="btn btn-primary w-100 btn-lg">
            Submit Registration
          </button>
        </form>
      </div>
    </div>
  );
};

export default Register;