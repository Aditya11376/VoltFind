import React, { useState } from 'react';
import { Mail, Send, User, MessageSquare, CheckCircle2, AlertCircle } from 'lucide-react';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';
import { getApiEndpoint } from '../utils/apiConfig.js';

export default function Contact() {
  const [formData, setFormData] = useState({ name: '', email: '', message: '' ,appName: 'voltfind'});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (errorMessage) setErrorMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');

    try {
      const endpoint = getApiEndpoint('/contact-us');

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
          // X-Internal-Secret is injected by Vite dev-server proxy (see vite.config.js)
        },
        body: JSON.stringify({
          ...formData,
          appName: formData.appName || 'voltfind'
        }),
      });

      const responseText = await response.text();
      let data;
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        data = { message: responseText };
      }

      if (!response.ok) {
        const fieldErrors = typeof data === 'object' && data !== null
          ? Object.values(data).filter(v => typeof v === 'string').join(', ')
          : '';
        throw new Error(data.errorMessage || data.message || fieldErrors || 'Failed to submit message. Please try again.');
      }

      setSubmitted(true);
      setFormData({ name: '', email: '', message: '', appName: 'voltfind' });
    } catch (error) {
      setErrorMessage(error.message || 'Something went wrong. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col justify-between pt-24 px-6 relative overflow-hidden selection:bg-amber-500 selection:text-black">
      
      {/* Fixed Navbar */}
      <Navbar />

      {/* Background Ambient Glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-amber-500/10 blur-[150px] pointer-events-none rounded-full" />

      {/* Main Card */}
      <div className="max-w-md w-full mx-auto bg-[#121212]/90 backdrop-blur-xl border border-neutral-800/80 rounded-3xl p-8 sm:p-10 shadow-2xl relative z-10 mb-10 mt-6">
        
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-2xl mb-4 shadow-inner">
            <Mail className="w-6 h-6" />
          </div>
          <h1 className="text-3xl font-black tracking-tight">Get in <span className="text-amber-500">Touch</span></h1>
          <p className="text-neutral-400 text-sm mt-2 leading-relaxed">Have questions about stations or need support? Drop us a message.</p>
        </div>

        {/* Error Banner */}
        {errorMessage && (
          <div className="mb-6 bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-2xl flex items-start gap-3 text-sm animate-fadeIn">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {submitted ? (
          <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 p-6 rounded-2xl text-center space-y-3 animate-fadeIn">
            <CheckCircle2 className="w-10 h-10 mx-auto text-amber-400" />
            <h3 className="font-bold text-lg text-white">Message Sent Successfully!</h3>
            <p className="text-sm text-neutral-300">Thank you for reaching out. Our support team will get back to you shortly.</p>
            <button 
              onClick={() => setSubmitted(false)}
              className="mt-4 px-5 py-2.5 bg-amber-500 text-black text-xs font-extrabold rounded-xl hover:bg-amber-400 transition cursor-pointer shadow-lg shadow-amber-500/20"
            >
              Send Another Message
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            
            {/* Name Field */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">Your Name</label>
              <div className="relative group">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 transition-colors group-focus-within:text-amber-500">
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

            {/* Email Field */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">Email Address</label>
              <div className="relative group">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 transition-colors group-focus-within:text-amber-500">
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

            {/* Message Field */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">Message</label>
              <div className="relative group">
                <span className="absolute top-3.5 left-3.5 pointer-events-none text-neutral-500 transition-colors group-focus-within:text-amber-500">
                  <MessageSquare className="w-4 h-4" />
                </span>
                <textarea 
                  name="message"
                  required
                  minLength={10}
                  maxLength={1000}
                  rows={4}
                  value={formData.message}
                  onChange={handleChange}
                  placeholder="How can we help you with VoltFind? (min 10 characters)"
                  className="w-full pl-10 pr-4 py-3 bg-[#0a0a0a] border border-neutral-800 rounded-xl text-white placeholder-neutral-600 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition text-sm resize-none shadow-inner"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button 
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-amber-400 text-black font-extrabold rounded-xl hover:brightness-110 transition flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer text-sm disabled:opacity-50 mt-2"
            >
              {loading ? (
                <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Send className="w-4 h-4 fill-current" /> Send Message
                </>
              )}
            </button>
          </form>
        )}

      </div>

      {/* Footer */}
      <Footer />

    </div>
  );
}