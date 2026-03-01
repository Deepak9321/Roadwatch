/**
 * Utility functions for user profile and display
 */

/**
 * Extract initials from a full name
 * @param {string} name - Full name (e.g., "John Doe")
 * @returns {string} Initials (e.g., "JD")
 */
export function getInitials(name) {
  if (!name || typeof name !== 'string') {
    return '?';
  }

  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

/**
 * Get a consistent color based on name for avatar background
 * @param {string} name - Full name
 * @returns {string} Tailwind color class
 */
export function getAvatarColor(name) {
  const colors = [
    'bg-blue-500',
    'bg-indigo-500',
    'bg-purple-500',
    'bg-pink-500',
    'bg-red-500',
    'bg-orange-500',
    'bg-yellow-500',
    'bg-green-500',
    'bg-teal-500',
    'bg-cyan-500',
  ];

  if (!name) return colors[0];

  // Use name length as seed for consistent color
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
}

/**
 * Create user avatar JSX component
 * @param {string} name - User's full name
 * @param {number} size - Avatar size in pixels (default: 40)
 * @returns {JSX.Element} Avatar component
 */
export function UserAvatar({ name = 'User', size = 40 }) {
  const initials = getInitials(name);
  const colorClass = getAvatarColor(name);

  const sizeClass =
    {
      24: 'w-6 h-6 text-xs',
      32: 'w-8 h-8 text-sm',
      40: 'w-10 h-10 text-base',
      48: 'w-12 h-12 text-lg',
      56: 'w-14 h-14 text-xl',
    }[size] || 'w-10 h-10 text-base';

  return (
    <div
      className={`${colorClass} ${sizeClass} rounded-full flex items-center justify-center font-semibold text-white shadow-md hover:shadow-lg transition`}
      title={name}
    >
      {initials}
    </div>
  );
}
