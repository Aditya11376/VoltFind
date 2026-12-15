import React, { useState } from 'react';
import { Mail, Lock, User, ArrowRight, Shield, KeyRound, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { getApiEndpoint } from '../utils/apiConfig.js';
import { setAuthSession } from '../utils/auth.js';

export default function Auth() {
  // 'login' | 'register' | 'verify-otp' | 'forgot'
  const [view, setView] = useState('login'); 
  const [formData, setFormData] = useState({ name: '', email: '', password: '', otp: '' });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    const API_BASE_URL = getApiEndpoint('/auth');
    let endpoint = '';
    let payload = {};

    if (view === 'login') {
      endpoint = `${API_BASE_URL}/login`;
      payload = { email: formData.email, password: formData.password };
    } else if (view === 'register') {
      endpoint = `${API_BASE_URL}/register`;
      payload = { name: formData.name, email: formData.email, password: formData.password };
    } else if (view === 'verify-otp') {
      endpoint = `${API_BASE_URL}/verify-otp`;
      payload = { email: formData.email, otp: formData.otp };
    } else if (view === 'forgot') {
      endpoint = `${API_BASE_URL}/forgot-password`;
      payload = { email: formData.email };
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const responseText = await response.text();
      let data = {};
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        data = { message: responseText };
      }

      if (!response.ok) {
        throw new Error(data.errorMessage || data.message || 'Operation failed on the grid server.');
      }

      if (view === 'register') {
        setSuccessMsg('Registration successful! Please check your email for the verification OTP.');
        setTimeout(() => {
          setView('verify-otp');
          setSuccessMsg('');
        }, 1500);
      } else if (view === 'verify-otp') {
        setSuccessMsg('Email verified successfully! You can now log in.');
        setTimeout(() => {
          setView('login');
          setSuccessMsg('');
        }, 1500);
      } else if (view === 'login') {
        setAuthSession(data.token || null, data.user || { email: formData.email });
        setSuccessMsg('Authentication successful. Accessing grid...');
        setTimeout(() => navigate('/'), 1000);
      } else if (view === 'forgot') {
        setSuccessMsg('Password reset link & instructions sent to your email.');
        // User mail par diye hue link se ResetPassword page par jayega
      }

    } catch (err) {
      console.error('API Error:', err);
      setErrorMsg(err.message || 'Failed to connect to Spring Boot backend server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col justify-between pt-24 px-6 relative overflow-hidden selection:bg-amber-500 selection:text-black">
      
      <Navbar />

      {/* Background Ambient Glows */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[300px] bg-amber-500/10 blur-[150px] pointer-events-none rounded-full" />

      {/* Main Authentication Card */}
      <div className="max-w-md w-full mx-auto bg-[#121212]/90 backdrop-blur-xl border border-neutral-800/80 rounded-3xl p-8 sm:p-10 shadow-2xl relative z-10 my-10">
        
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-2xl mb-4 shadow-inner">
            {view === 'verify-otp' ? <KeyRound className="w-6 h-6" /> : <Shield className="w-6 h-6" />}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {view === 'login' && <span>Grid <span className="text-amber-500">Sign In</span></span>}
            {view === 'register' && <span>Create <span className="text-amber-500">Account</span></span>}
            {view === 'verify-otp' && <span>Verify <span className="text-amber-500">Email OTP</span></span>}
            {view === 'forgot' && <span>Reset <span className="text-amber-500">Password</span></span>}
          </h1>
          <p className="text-neutral-400 text-xs sm:text-sm mt-2 leading-relaxed">
            {view === 'login' && 'Enter your telemetry credentials to access the grid.'}
            {view === 'register' && 'Join the next generation EV charging and route network.'}
            {view === 'verify-otp' && `Enter the 6-digit verification code sent to ${formData.email || 'your email'}.`}
            {view === 'forgot' && 'Enter your email address to receive a secure password reset link.'}
          </p>
        </div>

        {/* Feedback Banners */}
        {errorMsg && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl text-center">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs rounded-xl text-center flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Name Field (Register only) */}
          {view === 'register' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">Full Name</label>
              <div className="relative group">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-amber-500 transition-colors">
                  <User className="w-4 h-4" />
                </span>
                <input 
                  type="text" 
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="John Doe"
                  className="w-full pl-10 pr-4 py-3 bg-[#0a0a0a] border border-neutral-800 rounded-xl text-white placeholder-neutral-600 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition text-sm shadow-inner"
                />
              </div>
            </div>
          )}

          {/* Email Field (Hidden during OTP verification step to keep it clean) */}
          {view !== 'verify-otp' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">Email Address</label>
              <div className="relative group">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-amber-500 transition-colors">
                  <Mail className="w-4 h-4" />
                </span>
                <input 
                  type="email" 
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="doeJohn123@gmail.com"
                  className="w-full pl-10 pr-4 py-3 bg-[#0a0a0a] border border-neutral-800 rounded-xl text-white placeholder-neutral-600 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition text-sm shadow-inner"
                />
              </div>
            </div>
          )}

          {/* OTP Input Field (Verify-OTP view only) */}
          {view === 'verify-otp' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">6-Digit Code</label>
              <div className="relative group">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-amber-500 transition-colors">
                  <KeyRound className="w-4 h-4" />
                </span>
                <input 
                  type="text" 
                  name="otp"
                  required
                  maxLength={6}
                  value={formData.otp}
                  onChange={handleChange}
                  placeholder="123456"
                  className="w-full pl-10 pr-4 py-3 bg-[#0a0a0a] border border-neutral-800 rounded-xl text-white tracking-widest font-mono text-center placeholder-neutral-600 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition text-base shadow-inner"
                />
              </div>
            </div>
          )}

          {/* Password Field (Login & Register only) */}
          {(view === 'login' || view === 'register') && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400">Password</label>
                {view === 'login' && (
                  <button 
                    type="button"
                    onClick={() => { setView('forgot'); setErrorMsg(''); setSuccessMsg(''); }}
                    className="text-xs text-amber-500 hover:text-amber-400 font-medium transition"
                  >
                    Forgot Password?
                  </button>
                )}
              </div>
              <div className="relative group">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-amber-500 transition-colors">
                  <Lock className="w-4 h-4" />
                </span>
                <input 
                  type="password" 
                  name="password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-3 bg-[#0a0a0a] border border-neutral-800 rounded-xl text-white placeholder-neutral-600 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition text-sm shadow-inner"
                />
              </div>
            </div>
          )}

          {/* Submit Action Button */}
          <button 
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-amber-400 text-black font-extrabold rounded-xl hover:brightness-110 transition flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer text-sm disabled:opacity-50 mt-2"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                {view === 'login' && 'Sign In to Grid'}
                {view === 'register' && 'Continue to Verification'}
                {view === 'verify-otp' && 'Verify Email & Complete'}
                {view === 'forgot' && 'Send Reset Link'}
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* OAuth Section */}
        {view !== 'forgot' && view !== 'verify-otp' && (
          <>
            <div className="my-6 flex items-center gap-3">
              <div className="flex-1 h-px bg-neutral-800"></div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Or continue with</span>
              <div className="flex-1 h-px bg-neutral-800"></div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button 
                type="button"
                onClick={() => window.location.href = getApiEndpoint('/oauth2/authorization/google')}
                className="flex items-center justify-center gap-2 py-2.5 bg-[#0a0a0a] border border-neutral-800 rounded-xl text-xs font-bold text-neutral-300 hover:text-white hover:border-neutral-600 transition shadow-inner cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                Google
              </button>
              
              <button 
                type="button"
                onClick={() => window.location.href = getApiEndpoint('/oauth2/authorization/github')}
                className="flex items-center justify-center gap-2 py-2.5 bg-[#0a0a0a] border border-neutral-800 rounded-xl text-xs font-bold text-neutral-300 hover:text-white hover:border-neutral-600 transition shadow-inner cursor-pointer"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/>
                </svg>
                GitHub
              </button>
            </div>
          </>
        )}

        {/* Dynamic Navigation Toggles */}
        <div className="mt-8 text-center text-xs text-neutral-400">
          {view === 'login' && (
            <p>
              New to VoltFind?{' '}
              <button onClick={() => { setView('register'); setErrorMsg(''); setSuccessMsg(''); }} className="text-amber-500 hover:text-amber-400 font-bold transition">
                Create an account
              </button>
            </p>
          )}
          {view === 'register' && (
            <p>
              Already registered?{' '}
              <button onClick={() => { setView('login'); setErrorMsg(''); setSuccessMsg(''); }} className="text-amber-500 hover:text-amber-400 font-bold transition">
                Sign in
              </button>
            </p>
          )}
          {(view === 'forgot' || view === 'verify-otp') && (
            <p>
              Remember your password?{' '}
              <button onClick={() => { setView('login'); setErrorMsg(''); setSuccessMsg(''); }} className="text-amber-500 hover:text-amber-400 font-bold transition">
                Back to Sign In
              </button>
            </p>
          )}
        </div>

      </div>

      <Footer />

    </div>
  );
}