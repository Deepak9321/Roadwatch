'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';

export default function RootPage() {
  const router = useRouter();
  const { data: _session, status } = useSession();

  useEffect(() => {
    // Redirect based on session status
    if (status === 'loading') return;

    // Always redirect to /home for consistency
    router.push('/home');
  }, [status, router]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
      <div className="text-center space-y-4">
        <div className="text-6xl mb-4">🛣️</div>
        <h1 className="text-3xl font-bold text-gray-800">RoadWatch</h1>
        <p className="text-gray-600">Loading...</p>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mt-4"></div>
      </div>
    </div>
  );
}
