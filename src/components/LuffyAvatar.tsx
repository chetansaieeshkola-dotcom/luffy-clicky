interface LuffyAvatarProps {
  size?: number;
  className?: string;
}

/** Hand-drawn vector mascot: a cheerful pirate boy with a straw hat and red vest. */
export function LuffyAvatar({ size = 96, className = '' }: LuffyAvatarProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role="img"
      aria-label="Luffy, the Straw Hat pirate mascot"
    >
      <defs>
        <radialGradient id="luffy-sun" cx="50%" cy="32%" r="78%">
          <stop offset="0%" stopColor="#ffe999" />
          <stop offset="55%" stopColor="#ffb52e" />
          <stop offset="100%" stopColor="#df5a1f" />
        </radialGradient>
        <linearGradient id="luffy-vest" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f04434" />
          <stop offset="100%" stopColor="#a81717" />
        </linearGradient>
        <clipPath id="luffy-clip">
          <circle cx="100" cy="100" r="95" />
        </clipPath>
      </defs>

      <circle cx="100" cy="100" r="96" fill="url(#luffy-sun)" />

      <g clipPath="url(#luffy-clip)">
        {/* sea behind the shoulders */}
        <path d="M0 152 Q30 138 60 152 T120 152 T180 152 T240 152 V200 H0 Z" fill="#1d72bd" opacity="0.9" />
        <path d="M0 172 Q30 160 60 172 T120 172 T180 172 T240 172 V200 H0 Z" fill="#0f4f8f" opacity="0.92" />

        {/* vest and chest */}
        <path d="M26 206 Q32 156 76 144 L124 144 Q168 156 174 206 Z" fill="url(#luffy-vest)" />
        <path d="M76 144 L100 178 L124 144 L112 140 L100 158 L88 140 Z" fill="#f6cf9a" />
        <path d="M76 144 L100 178 L88 140 Z" fill="#000000" opacity="0.12" />

        {/* neck */}
        <rect x="84" y="118" width="32" height="34" rx="12" fill="#e5a565" />

        {/* ears */}
        <circle cx="57" cy="99" r="7.5" fill="#e9ad6c" />
        <circle cx="143" cy="99" r="7.5" fill="#e9ad6c" />

        {/* face */}
        <ellipse cx="100" cy="95" rx="42" ry="44" fill="#f6c384" />

        {/* hair at the sides */}
        <path d="M57 82 Q51 104 62 118 Q59 100 70 86 Z" fill="#1a1a22" />
        <path d="M143 82 Q149 104 138 118 Q141 100 130 86 Z" fill="#1a1a22" />

        {/* eyes */}
        <ellipse cx="84" cy="96" rx="6" ry="8.2" fill="#1a1a22" />
        <ellipse cx="116" cy="96" rx="6" ry="8.2" fill="#1a1a22" />
        <circle cx="86" cy="93" r="2.3" fill="#ffffff" />
        <circle cx="118" cy="93" r="2.3" fill="#ffffff" />

        {/* scar under the eye */}
        <path d="M72 107 L82 110 M73 113 L81 108" stroke="#a35a30" strokeWidth="2.4" strokeLinecap="round" />

        {/* nose */}
        <path d="M99 101 q2 3 0 5" fill="none" stroke="#d19257" strokeWidth="2.2" strokeLinecap="round" />

        {/* big grin */}
        <path d="M71 111 Q100 144 129 111 Q100 124 71 111 Z" fill="#ffffff" stroke="#5b2a17" strokeWidth="3.4" strokeLinejoin="round" />
        <path d="M68 114 q-4 3 -3 8 M132 114 q4 3 3 8" fill="none" stroke="#5b2a17" strokeWidth="2.6" strokeLinecap="round" />

        {/* straw hat */}
        <path d="M52 58 Q58 14 100 12 Q142 14 148 58 Q100 42 52 58 Z" fill="#ffd24a" stroke="#a86d12" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M74 28 Q100 44 126 28" fill="none" stroke="#e0a52a" strokeWidth="2.2" />
        <path d="M54 51 Q100 34 146 51 L146 60 Q100 43 54 60 Z" fill="#d92b2b" stroke="#9e1a17" strokeWidth="2" />
        <ellipse cx="100" cy="60" rx="74" ry="17" fill="#ffd24a" stroke="#a86d12" strokeWidth="3.5" />
        <path d="M32 59 Q100 73 168 59" fill="none" stroke="#e9b32f" strokeWidth="2.2" />
      </g>

      <circle cx="100" cy="100" r="94" fill="none" stroke="#3b1e0c" strokeWidth="5" />
    </svg>
  );
}

/** Small straw hat mark used as a simple icon. */
export function StrawHatMark({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 48" role="img" aria-label="Straw hat">
      <path d="M18 30 Q18 8 32 7 Q46 8 46 30 Q32 23 18 30 Z" fill="#ffd24a" stroke="#7a4a0a" strokeWidth="3" />
      <path d="M18 25 Q32 18 46 25 L46 31 Q32 24 18 31 Z" fill="#d92b2b" />
      <ellipse cx="32" cy="32" rx="28" ry="9" fill="#ffd24a" stroke="#7a4a0a" strokeWidth="3" />
      <path d="M8 32 Q32 39 56 32" fill="none" stroke="#e0a52a" strokeWidth="2" />
    </svg>
  );
}
