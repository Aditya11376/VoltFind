import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Zap, Menu, X, MapPin, Compass, Mail, Shield, User } from 'lucide-react';
import { getProfilePath, isUserAuthenticated } from '../utils/auth.js';

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  const profilePath = getProfilePath();

  // Check if user is logged-in (or on /stations for testing)
  const isLoggedIn = isUserAuthenticated() || location.pathname.startsWith('/stations');
  
  // Current page checks
  const isAuthPage = location.pathname === '/auth';
  const isProfilePage = location.pathname.startsWith('/profile');

  const navLinks = [
    { name: 'Home', path: '/', icon: Compass },
    { name: 'Stations', path: '/stations', icon: MapPin },
    { name: 'Contact', path: '/contact', icon: Mail },
  ];

  return (
    <header className="fixed top-0 left-0 right-0 z-50 w-full bg-[#0a0a0a] border-b border-neutral-800/80 shadow-2xl">
      <div className="max-w-6xl mx-auto px-6 h-20 grid grid-cols-3 items-center">
        
        {/* 1. Left Section: Brand Logo */}
        <div className="flex items-center justify-start">
          <Link to="/" className="flex items-center gap-2.5 text-white font-black tracking-wider text-xl group">
            <div className="p-2 bg-amber-500 rounded-xl text-black shadow-lg shadow-amber-500/20 group-hover:scale-105 transition-transform">
              <Zap className="w-5 h-5 fill-current" />
            </div>
            VOLT<span className="text-amber-500">FIND</span>
          </Link>
        </div>

        {/* 2. Center Section: Desktop Navigation Links (Always Centered) */}
        <div className="hidden md:flex items-center justify-center">
          <nav className="flex items-center gap-1 bg-[#121212] border border-neutral-800/80 p-1.5 rounded-2xl shadow-inner">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const active = isActive(link.path);
              return (
                <Link
                  key={link.name}
                  to={link.path}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    active
                      ? 'bg-amber-500 text-black shadow-md shadow-amber-500/20'
                      : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-black' : 'text-amber-500'}`} />
                  {link.name}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* 3. Right Section: Desktop Action Button */}
        <div className="hidden md:flex items-center justify-end">
          {!isAuthPage && !isProfilePage ? (
            isLoggedIn ? (
              <Link
                to={profilePath}
                className={`px-5 py-2.5 border rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shadow-sm ${
                  isProfilePage
                    ? 'bg-amber-500 border-amber-500 text-black shadow-amber-500/20'
                    : 'bg-[#161616] border-neutral-800 hover:border-amber-500/50 text-white hover:shadow-amber-500/10'
                }`}
              >
                <User className="w-3.5 h-3.5 text-amber-500" />
                Profile
              </Link>
            ) : (
              <Link
                to="/auth"
                className="px-5 py-2.5 bg-[#161616] border border-neutral-800 hover:border-amber-500/50 text-white text-xs font-extrabold rounded-xl transition-all shadow-sm hover:shadow-amber-500/10 flex items-center gap-2"
              >
                <Shield className="w-3.5 h-3.5 text-amber-500" />
                Grid Login
              </Link>
            )
          ) : (
            <div className="w-[100px]" /> // Spacer when on Auth or Profile page
          )}
        </div>

        {/* Mobile Menu Button */}
        <div className="flex md:hidden justify-end col-span-2">
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="p-2.5 bg-[#161616] border border-neutral-800 rounded-xl text-neutral-300 hover:text-white transition"
            aria-label="Toggle Menu"
          >
            {isOpen ? <X className="w-5 h-5 text-amber-500" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

      </div>

      {/* Mobile Dropdown Menu */}
      {isOpen && (
        <div className="md:hidden bg-[#121212] border-b border-neutral-800 px-6 py-6 space-y-3 animate-fadeIn">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const active = isActive(link.path);
            return (
              <Link
                key={link.name}
                to={link.path}
                onClick={() => setIsOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                  active
                    ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/20'
                    : 'text-neutral-300 bg-[#0a0a0a] border border-neutral-800/80 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-black' : 'text-amber-500'}`} />
                {link.name}
              </Link>
            );
          })}
          
          {/* Mobile Action Button Control */}
          {!isAuthPage && !isProfilePage && (
            <div className="pt-2">
              {isLoggedIn ? (
                <Link
                  to={profilePath}
                  onClick={() => setIsOpen(false)}
                  className="w-full py-3 bg-amber-500 text-black text-xs font-extrabold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
                >
                  <User className="w-4 h-4" /> Profile
                </Link>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setIsOpen(false)}
                  className="w-full py-3 bg-amber-500 text-black text-xs font-extrabold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
                >
                  <Shield className="w-4 h-4" /> Grid Login
                </Link> 
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}