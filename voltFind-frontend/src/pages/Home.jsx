import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MapPin, Shield, Cpu, ArrowRight, Activity, Terminal, User } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { getProfilePath, isUserAuthenticated } from '../utils/auth.js';

export default function Home() {
  const location = useLocation();

  // Check if user is logged-in or on /stations route
  const isLoggedIn = isUserAuthenticated() || location.pathname.startsWith('/stations');
  const profilePath = getProfilePath();

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col justify-between selection:bg-amber-500 selection:text-black">
      
      {/* Fixed Navbar */}
      <Navbar />

      {/* Main Content Area */}
      <main className="pt-24">
        
        {/* 1. Hero Section */}
        <section className="relative px-6 py-16 lg:py-24 overflow-hidden flex flex-col items-center text-center">
          
          {/* Background Ambient Glows */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-amber-500/10 blur-[160px] pointer-events-none rounded-full" />
          
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#161616] border border-neutral-800 rounded-full text-xs font-bold text-amber-400 mb-8 shadow-inner animate-fadeIn">
            <Activity className="w-3.5 h-3.5 animate-pulse" />
            Next Generation EV Telemetry & Station Discovery Network
          </div>

          {/* Headline */}
          <h1 className="max-w-4xl text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.1] mb-6">
            Powering the Future of <span className="text-amber-500">Electric Mobility</span>
          </h1>

          {/* Subtitle */}
          <p className="max-w-2xl text-neutral-400 text-sm sm:text-base leading-relaxed mb-10">
            Discover verified charging hubs instantly, monitor live grid sync statuses, and experience seamless event driven EV route planning built for performance.
          </p>

          {/* Call to Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
            <Link
              to="/stations"
              className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-amber-500 to-amber-400 text-black font-extrabold rounded-2xl hover:brightness-110 transition flex items-center justify-center gap-3 shadow-xl shadow-amber-500/20 text-sm"
            >
              <MapPin className="w-4 h-4" /> Explore Stations <ArrowRight className="w-4 h-4" />
            </Link>
            
            {/* Dynamic Button: Profile if logged-in/stations, else Grid Login */}
            {isLoggedIn ? (
              <Link
                to={profilePath}
                className="w-full sm:w-auto px-8 py-4 bg-[#121212] border border-neutral-800 hover:border-amber-500/50 text-white font-extrabold rounded-2xl transition flex items-center justify-center gap-2 text-sm shadow-sm"
              >
                <User className="w-4 h-4 text-amber-500" /> View Profile
              </Link>
            ) : (
              <Link
                to="/auth"
                className="w-full sm:w-auto px-8 py-4 bg-[#121212] border border-neutral-800 hover:border-amber-500/50 text-white font-extrabold rounded-2xl transition flex items-center justify-center gap-2 text-sm shadow-sm"
              >
                <Shield className="w-4 h-4 text-amber-500" /> Grid Login
              </Link>
            )}
          </div>
        </section>

        {/* 2. Architecture Overview Section */}
        <section className="px-6 py-20 border-t border-neutral-800/60 bg-[#0d0d0d]">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-lg text-xs font-bold uppercase tracking-wider">
                <Cpu className="w-3.5 h-3.5" /> Architecture Overview
              </div>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
                Built on <span className="text-amber-500">Cloud Native</span> Microservices & Spring Boot
              </h2>
              <p className="text-neutral-400 text-sm leading-relaxed">
                VoltFind is engineered as a robust real time platform designed to streamline EV station discovery. Utilizing event driven architectures, reactive patterns, and high performance frontend interfaces, it guarantees seamless grid status updates and lightning fast queries.
              </p>
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="p-4 bg-[#121212] border border-neutral-800 rounded-2xl">
                  <h4 className="text-white font-bold text-sm mb-1">Spring Cloud</h4>
                  <p className="text-xs text-neutral-500">Microservice orchestration & discovery</p>
                </div>
                <div className="p-4 bg-[#121212] border border-neutral-800 rounded-2xl">
                  <h4 className="text-white font-bold text-sm mb-1">React & Vite</h4>
                  <p className="text-xs text-neutral-500">High speed modular frontend UI</p>
                </div>
              </div>
            </div>

            {/* Terminal Widget */}
            <div className="p-6 bg-[#121212] border border-neutral-800/80 rounded-3xl relative shadow-2xl overflow-hidden group font-mono">
              <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-amber-500/10 blur-[80px] rounded-full pointer-events-none" />
              <div className="space-y-4 relative z-10">
                <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-amber-500" />
                    <span className="text-xs font-bold text-neutral-300">CORE_TELEMETRY.sys</span>
                  </div>
                  <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold"><span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> Active</span>
                </div>
                <div className="text-xs text-neutral-400 leading-relaxed space-y-1.5">
                  <p>&gt; Connecting to station network...</p>
                  <p>&gt; Fetching charger availability...</p>
                  <p>&gt; Syncing station telemetry...</p>
                  <p>&gt; Event stream: <span className="text-emerald-400 font-bold">ACTIVE</span></p>
                  <p>&gt; Network status: <span className="text-amber-400 font-bold">OPERATIONAL</span></p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. How It Works Section */}
        <section className="px-6 py-24 max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-4">How <span className="text-amber-500">VoltFind</span> Works</h2>
            <p className="text-neutral-400 text-sm">A robust event driven pipeline designed to keep your EV charged and synchronized.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            
            <div className="p-6 bg-[#121212] border border-neutral-800 rounded-3xl relative hover:border-amber-500/30 transition">
              <div className="text-3xl font-black text-amber-500/30 mb-3 font-mono">Discover</div>
              <h3 className="text-base font-bold text-white mb-2">Find Stations</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Find verified EV charging stations with real time availability, connector types, and station information.
              </p>
            </div>

            <div className="p-6 bg-[#121212] border border-neutral-800 rounded-3xl relative hover:border-amber-500/30 transition">
              <div className="text-3xl font-black text-amber-500/30 mb-3 font-mono">Stream</div>
              <h3 className="text-base font-bold text-white mb-2">Event Processing</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Event driven services continuously process charging, station, and telemetry updates across the network.
              </p>
            </div>

            <div className="p-6 bg-[#121212] border border-neutral-800 rounded-3xl relative hover:border-amber-500/30 transition">
              <div className="text-3xl font-black text-amber-500/30 mb-3 font-mono">Decide</div>
              <h3 className="text-base font-bold text-white mb-2">Smart Route Planning</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Real time data enables smarter station selection and optimized EV route planning.
              </p>
            </div>

            <div className="p-6 bg-[#121212] border border-neutral-800 rounded-3xl relative hover:border-amber-500/30 transition">
              <div className="text-3xl font-black text-amber-500/30 mb-3 font-mono">Scale</div>
              <h3 className="text-base font-bold text-white mb-2">Cloud Scalability</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Cloud native microservices allow individual services to scale independently as the charging network grows.
              </p>
            </div>

          </div>
        </section>

      </main>

      {/* 4. Footer */}
      <Footer />

    </div>
  );
}