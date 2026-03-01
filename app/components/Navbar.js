'use client';

import { signOut, useSession } from 'next-auth/react';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { getInitials, getAvatarColor } from '@/lib/userProfile';

export default function Navbar() {
  const { data: session, status } = useSession();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Prevent hydration mismatch by only rendering interactive elements after mount
  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      // Sign out with callback to ensure session is cleared and redirect to login
      await signOut({ 
        redirect: true, 
        callbackUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/login`
      });
    } catch (error) {
      console.error('Logout error:', error);
      setIsLoggingOut(false);
    }
  };

  return (
    <nav className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
        {/* Logo/Brand */}
        <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-lg">🛣️</span>
          </div>
          <span className="text-xl font-bold text-gray-900 hidden sm:inline">RoadWatch</span>
        </Link>

        {/* Navigation Links */}
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2">
            <Link
              href="/map"
              className="text-gray-600 hover:text-gray-900 px-3 py-2 rounded hover:bg-gray-100 text-sm transition font-medium"
            >
              🗺️ Map
            </Link>
            {/* Hotspots and Dashboard pages not yet implemented - commenting out to prevent hydration errors */}
            {/* <Link
              href="/hotspots"
              className="text-gray-600 hover:text-gray-900 px-3 py-2 rounded hover:bg-gray-100 text-sm transition font-medium"
            >
              🔥 Hotspots
            </Link>
            <Link
              href="/dashboard"
              className="text-gray-600 hover:text-gray-900 px-3 py-2 rounded hover:bg-gray-100 text-sm transition font-medium"
            >
              📊 Dashboard
            </Link> */}
            {mounted && session?.user?.role === 'admin' && (
              <Link
                href="/admin"
                className="text-gray-600 hover:text-gray-900 px-3 py-2 rounded hover:bg-gray-100 text-sm transition font-medium"
              >
                ⚙️ Admin
              </Link>
            )}
          </div>

          <div className="w-px h-6 bg-gray-200"></div>

          {/* User Menu / Auth */}
          {mounted && (
            <>
              {session ? (
                <div className="flex items-center gap-3 group relative">
                  {/* Avatar */}
                  <div
                    className={`${getAvatarColor(session?.user?.name)} w-10 h-10 rounded-full flex items-center justify-center font-semibold text-white shadow-md hover:shadow-lg transition cursor-pointer ring-2 ring-transparent group-hover:ring-blue-400`}
                    title={session?.user?.name}
                  >
                    {getInitials(session?.user?.name)}
                  </div>

                  {/* Dropdown Menu */}
                  <div className="hidden group-hover:block absolute right-0 top-12 bg-white border border-gray-200 rounded-lg shadow-lg py-2 min-w-56 z-50 animate-fade-in">
                    {/* User Info */}
                    <div className="px-4 py-3 border-b border-gray-100">
                      <p className="text-sm font-semibold text-gray-900">{session?.user?.name}</p>
                      <p className="text-xs text-gray-500 mt-1">{session?.user?.email}</p>
                      {session?.user?.role === 'admin' && (
                        <div className="mt-2 inline-flex items-center gap-1 bg-purple-50 text-purple-700 px-2 py-1 rounded text-xs font-medium">
                          👑 Admin User
                        </div>
                      )}
                    </div>

                    {/* Navigation Links (Mobile) */}
                    <div className="md:hidden border-b border-gray-100 py-2">
                      <Link
                        href="/map"
                        className="block text-gray-600 hover:text-gray-900 hover:bg-gray-50 px-4 py-2 text-sm transition"
                      >
                        🗺️ Map
                      </Link>
                      {session?.user?.role === 'admin' && (
                        <Link
                          href="/admin"
                          className="block text-gray-600 hover:text-gray-900 hover:bg-gray-50 px-4 py-2 text-sm transition"
                        >
                          ⚙️ Admin
                        </Link>
                      )}
                    </div>

                    {/* Logout Button */}
                    <button
                      onClick={handleLogout}
                      disabled={isLoggingOut}
                      className="w-full text-left text-sm text-red-600 hover:bg-red-50 hover:text-red-700 px-4 py-2 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      <span>🚪</span>
                      <span>{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    href="/login"
                    className="text-gray-600 hover:text-gray-900 px-3 py-2 rounded hover:bg-gray-100 text-sm transition font-medium"
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold transition text-sm"
                  >
                    Sign Up
                  </Link>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
