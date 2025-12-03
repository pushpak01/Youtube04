// components/profile/LoadingState.js
import ParticleBackground from '../ui/ParticleBackground';

export default function LoadingState() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-dark-950 via-dark-900 to-dark-800 relative">
      <ParticleBackground />
      <div className="cyber-grid opacity-20 pointer-events-none"></div>

      <div className="relative z-10 max-w-6xl mx-auto p-6">
        <div className="card-holographic p-8 mb-8 animate-pulse">
          <div className="flex items-center space-x-6">
            <div className="w-32 h-32 bg-gray-700 rounded-full"></div>
            <div className="flex-1">
              <div className="h-8 bg-gray-700 rounded-lg w-1/3 mb-4"></div>
              <div className="h-4 bg-gray-700 rounded w-2/3 mb-2"></div>
              <div className="h-4 bg-gray-700 rounded w-1/2"></div>
            </div>
          </div>
        </div>

        <div className="card-holographic p-8 animate-pulse">
          <div className="h-6 bg-gray-700 rounded w-1/4 mb-6"></div>
          {[1, 2, 3].map(i => (
            <div key={i} className="h-20 bg-gray-700 rounded-xl mb-4"></div>
          ))}
        </div>
      </div>
    </div>
  );
}