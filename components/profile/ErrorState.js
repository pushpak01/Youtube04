// components/profile/ErrorState.js
import { User } from 'lucide-react';
import ParticleBackground from '../ui/ParticleBackground';

export default function ErrorState({ error, router }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-dark-950 via-dark-900 to-dark-800 flex items-center justify-center p-6 relative">
      <ParticleBackground />
      <div className="cyber-grid opacity-20 pointer-events-none"></div>

      <div className="text-center max-w-md relative z-10">
        <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/30">
          <User size={32} className="text-red-400" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Profile Not Found</h2>
        <p className="text-gray-400 mb-6">{error}</p>
        <button
          onClick={() => router.push('/')}
          className="px-6 py-3 bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-600 hover:to-purple-600 text-white font-semibold rounded-xl transition-all duration-300 hover:scale-105 shadow-neon-blue"
        >
          Return Home
        </button>
      </div>
    </div>
  );
}