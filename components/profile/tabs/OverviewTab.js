import { useState, useEffect } from 'react';
import { User, Settings, Edit3, UserCircle, Edit } from 'lucide-react';

export default function OverviewTab({ profileData, isOwnProfile }) {
  const [showCustomization, setShowCustomization] = useState(false);
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [newBio, setNewBio] = useState(profileData?.bio || '');
  const [isUpdatingBio, setIsUpdatingBio] = useState(false);

  // Update newBio when profileData changes
  useEffect(() => {
    setNewBio(profileData?.bio || '');
  }, [profileData?.bio]);

  const handleUpdateBio = async () => {
    if (!isOwnProfile) return;

    setIsUpdatingBio(true);
    try {
      // Call API to update bio
      const response = await fetch('/api/profile/update-bio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          walletAddress: profileData.walletAddress,
          newBio: newBio
        })
      });

      if (!response.ok) {
        throw new Error('Failed to update bio');
      }

      setIsEditingBio(false);
      // Trigger profile refresh
      window.dispatchEvent(new CustomEvent('profileUpdated'));
    } catch (error) {
      console.error('Error updating bio:', error);
      alert('Failed to update bio: ' + error.message);
    } finally {
      setIsUpdatingBio(false);
    }
  };

  const handleCancelEdit = () => {
    setNewBio(profileData?.bio || '');
    setIsEditingBio(false);
  };

  return (
    <div className="space-y-8">
      {/* Bio Section */}
      {profileData?.bio || isOwnProfile ? (
        <BioSection
          bio={profileData?.bio}
          isOwnProfile={isOwnProfile}
          isEditing={isEditingBio}
          newBio={newBio}
          setNewBio={setNewBio}
          onEdit={() => setIsEditingBio(true)}
          onSave={handleUpdateBio}
          onCancel={handleCancelEdit}
          isUpdating={isUpdatingBio}
          bioChangeCount={profileData?.bioChangeCount}
          remainingBioChanges={profileData?.remainingBioChanges}
        />
      ) : null}

      {/* Profile Customization Button - Only show for own profile */}
      {isOwnProfile && (
        <div className="text-center">
          <button
            onClick={() => setShowCustomization(!showCustomization)}
            className="px-6 py-4 bg-gradient-to-r from-cyan-500 to-purple-600 text-white font-bold rounded-2xl hover:shadow-neon-blue hover:scale-105 transition-all duration-300 flex items-center space-x-3 mx-auto shadow-lg"
          >
            <Settings size={20} />
            <span>Customize Profile</span>
            <Edit3 size={20} />
          </button>

          {/* Customization Options */}
          {showCustomization && (
            <div className="mt-6 bg-gray-900/50 p-6 rounded-2xl border border-cyan-400/30">
              <h4 className="text-xl font-bold text-cyan-400 mb-4 flex items-center space-x-2">
                <Edit3 size={20} />
                <span>Profile Customization</span>
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-md mx-auto">
                {/* Change Name */}
                <button className="p-4 bg-gray-800/50 rounded-xl border border-cyan-400/20 hover:border-cyan-400/50 transition-all duration-300 hover:scale-105 flex items-center space-x-3">
                  <UserCircle size={20} className="text-cyan-400" />
                  <div className="text-left">
                    <div className="text-white font-medium">Change Name</div>
                    <div className="text-gray-400 text-sm">Update your display name</div>
                  </div>
                </button>

                {/* Edit Bio */}
                <button
                  onClick={() => setIsEditingBio(true)}
                  className="p-4 bg-gray-800/50 rounded-xl border border-purple-400/20 hover:border-purple-400/50 transition-all duration-300 hover:scale-105 flex items-center space-x-3"
                >
                  <Edit3 size={20} className="text-purple-400" />
                  <div className="text-left">
                    <div className="text-white font-medium">Edit Bio</div>
                    <div className="text-gray-400 text-sm">Update your profile description</div>
                    {profileData?.remainingBioChanges !== undefined && (
                      <div className="text-purple-300 text-xs mt-1">
                        {profileData.remainingBioChanges} changes remaining
                      </div>
                    )}
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BioSection({
  bio,
  isOwnProfile,
  isEditing,
  newBio,
  setNewBio,
  onEdit,
  onSave,
  onCancel,
  isUpdating,
  bioChangeCount,
  remainingBioChanges
}) {
  if (isEditing) {
    return (
      <div>
        <h3 className="text-2xl font-bold mb-4 flex items-center space-x-3 text-cyan-400">
          <User size={24} />
          <span>About</span>
        </h3>
        <div className="bg-gray-900/30 p-6 rounded-2xl border border-cyan-400/20">
          <textarea
            value={newBio}
            onChange={(e) => setNewBio(e.target.value)}
            placeholder="Tell everyone about yourself (max 150 characters)..."
            rows={3}
            className="w-full px-3 py-2 bg-gray-800 border border-cyan-400/50 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-cyan-400 resize-none"
            maxLength={150}
            disabled={isUpdating}
          />
          <div className="flex justify-between items-center mt-3">
            <div className="flex space-x-2">
              <button
                onClick={onSave}
                disabled={isUpdating || newBio === bio}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 disabled:bg-gray-600 text-white rounded-lg transition-colors flex items-center space-x-2"
              >
                {isUpdating ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : null}
                <span>Save Bio</span>
              </button>
              <button
                onClick={onCancel}
                disabled={isUpdating}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
            <div className="text-right">
              <p className="text-gray-400 text-sm">
                {newBio.length}/150 characters
              </p>
              {remainingBioChanges !== undefined && (
                <p className="text-cyan-400 text-xs">
                  {remainingBioChanges} changes remaining
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-2xl font-bold flex items-center space-x-3 text-cyan-400">
          <User size={24} />
          <span>About</span>
        </h3>
        {isOwnProfile && (
          <button
            onClick={onEdit}
            className="flex items-center space-x-2 px-3 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg transition-colors"
          >
            <Edit size={16} />
            <span>Edit Bio</span>
          </button>
        )}
      </div>

      {bio ? (
        <div className="relative">
          <p className="text-cyan-200 leading-relaxed text-lg bg-gray-900/30 p-6 rounded-2xl border border-cyan-400/20">
            {bio}
          </p>
          {isOwnProfile && remainingBioChanges !== undefined && (
            <div className="absolute -top-2 -right-2 bg-cyan-600 text-white text-xs px-2 py-1 rounded-full">
              {remainingBioChanges} changes left
            </div>
          )}
        </div>
      ) : isOwnProfile ? (
        <div className="bg-gray-900/30 p-6 rounded-2xl border border-cyan-400/20 border-dashed">
          <p className="text-gray-400 text-center">
            No bio yet.
            <button
              onClick={onEdit}
              className="text-cyan-400 hover:text-cyan-300 ml-1 underline"
            >
              Add a bio
            </button>
          </p>
        </div>
      ) : (
        <div className="bg-gray-900/30 p-6 rounded-2xl border border-gray-600">
          <p className="text-gray-400 text-center">
            This user hasn't added a bio yet.
          </p>
        </div>
      )}
    </div>
  );
}