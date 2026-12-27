import React from 'react';
import type { ArchetypeId } from '../types/game';

interface AvatarProps {
  variant: ArchetypeId | 'karim' | 'abdo' | 'driver';
  mood?: 'normal' | 'urgent' | 'angry' | 'happy' | 'sleep';
  size?: number;
}

/**
 * Handcrafted 2D stylized Egyptian character portraits in crisp inline SVG.
 * Easily replaceable later with illustrated PNG/WebP sprite sheets if desired.
 */
export const CharacterAvatar: React.FC<AvatarProps> = ({
  variant,
  mood = 'normal',
  size = 46,
}) => {
  const skinMap: Record<AvatarProps['variant'], string> = {
    karim: '#e6b18a',
    abdo: '#d99e73',
    driver: '#c8875b',
    friendly_student: '#e5b28c',
    sleeper: '#dfb08a',
    big_bill_kabini: '#d89b6f',
    rushed_employee: '#e0ab82',
    kind_hajja: '#e7b996',
    monakef: '#cf8f63',
    folding_seat_jumper: '#dca47b',
    exact_changer: '#d2966a',
  };

  const shirtMap: Record<AvatarProps['variant'], string> = {
    karim: '#2563eb',
    abdo: '#0d9488',
    driver: '#78350f',
    friendly_student: '#0284c7',
    sleeper: '#4f46e5',
    big_bill_kabini: '#581c87',
    rushed_employee: '#b45309',
    kind_hajja: '#a16207',
    monakef: '#9f1239',
    folding_seat_jumper: '#be185d',
    exact_changer: '#047857',
  };

  const skin = skinMap[variant];
  const shirt = shirtMap[variant];

  const isSleeping = mood === 'sleep';
  const isAngry = mood === 'angry' || mood === 'urgent';
  const isHappy = mood === 'happy';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="char-avatar-svg"
      aria-hidden="true"
    >
      {/* Background circle */}
      <circle cx="32" cy="32" r="30" fill="#231c17" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />

      {/* Shoulders / Clothing */}
      <path d="M12 58C14 46 22 43 32 43C42 43 50 46 52 58" fill={shirt} />

      {/* Tie for rushed employee or suit collar for kabini */}
      {variant === 'rushed_employee' && (
        <path d="M32 44L29 56H35L32 44Z" fill="#ef4444" />
      )}
      {variant === 'big_bill_kabini' && (
        <>
          <path d="M23 44L32 54L41 44" stroke="#f8fafc" strokeWidth="3" fill="none" />
          <path d="M32 46L30 56H34L32 46Z" fill="#f59e0b" />
        </>
      )}

      {/* Hijab / Scarf behind head for Hajja */}
      {variant === 'kind_hajja' && (
        <path
          d="M14 48C13 28 18 14 32 14C46 14 51 28 50 48C46 53 18 53 14 48Z"
          fill="#eab308"
          stroke="#ca8a04"
          strokeWidth="2"
        />
      )}

      {/* Hoodie back for sleeper */}
      {variant === 'sleeper' && (
        <path
          d="M15 44C15 24 20 14 32 14C44 14 49 24 49 44Z"
          fill="#3730a3"
        />
      )}

      {/* Neck & Head */}
      <rect x="27" y="38" width="10" height="8" rx="4" fill={skin} />
      <ellipse cx="32" cy="29" rx="13" ry="14" fill={skin} />

      {/* Hair / Cap / Headwear */}
      {variant === 'karim' && (
        <path d="M19 25C19 16 26 13 33 14C40 14 45 18 45 25C41 21 36 20 30 21C25 22 21 23 19 25Z" fill="#1e1b18" />
      )}
      {variant === 'abdo' && (
        <>
          <path d="M18 24C19 15 25 13 32 13C39 13 45 15 46 24Z" fill="#14b8a6" />
          <rect x="16" y="21" width="32" height="4" rx="2" fill="#0f766e" />
        </>
      )}
      {variant === 'driver' && (
        <>
          <path d="M19 23C20 16 25 14 32 14C39 14 44 16 45 23C41 20 23 20 19 23Z" fill="#27272a" />
          {/* Sunglasses pushed up on forehead */}
          <rect x="22" y="16" width="9" height="5" rx="2" fill="#09090b" stroke="#f59e0b" strokeWidth="1.2" />
          <rect x="33" y="16" width="9" height="5" rx="2" fill="#09090b" stroke="#f59e0b" strokeWidth="1.2" />
        </>
      )}
      {variant === 'friendly_student' && (
        <path d="M19 25C18 16 25 12 33 13C41 13 46 17 45 25C40 20 25 20 19 25Z" fill="#292524" />
      )}
      {variant === 'big_bill_kabini' && (
        <path d="M19 24C20 16 25 14 32 14C39 14 44 16 45 24C41 20 23 20 19 24Z" fill="#18181b" />
      )}
      {variant === 'rushed_employee' && (
        <path d="M19 24C20 17 25 15 32 15C39 15 44 17 45 24C40 21 24 21 19 24Z" fill="#3f3f46" />
      )}
      {variant === 'monakef' && (
        <>
          <path d="M19 23C21 15 26 14 32 14C38 14 43 15 45 23Z" fill="#be123c" />
          <path d="M16 22H48" stroke="#881337" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {variant === 'folding_seat_jumper' && (
        <path d="M19 24C20 15 27 12 34 13C41 14 45 18 45 24C41 20 23 21 19 24Z" fill="#1c1917" />
      )}
      {variant === 'exact_changer' && (
        <path d="M19 24C21 16 26 15 32 15C38 15 43 16 45 24C41 21 23 21 19 24Z" fill="#71717a" />
      )}

      {/* Eyes */}
      {isSleeping ? (
        <>
          <path d="M23 29Q26 31 29 29" stroke="#1e1b18" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M35 29Q38 31 41 29" stroke="#1e1b18" strokeWidth="2.2" strokeLinecap="round" />
          <text x="44" y="20" fill="#a5b4fc" fontSize="11" fontWeight="900">Z</text>
          <text x="51" y="14" fill="#c7d2fe" fontSize="9" fontWeight="900">z</text>
        </>
      ) : variant === 'big_bill_kabini' ? (
        <>
          {/* Cool sunglasses */}
          <rect x="20" y="25" width="11" height="7" rx="2.5" fill="#09090b" stroke="#e9d5ff" strokeWidth="1.2" />
          <rect x="33" y="25" width="11" height="7" rx="2.5" fill="#09090b" stroke="#e9d5ff" strokeWidth="1.2" />
          <line x1="31" y1="28" x2="33" y2="28" stroke="#e9d5ff" strokeWidth="1.5" />
        </>
      ) : (
        <>
          <circle cx="26.5" cy="28.5" r="2.2" fill="#18181b" />
          <circle cx="37.5" cy="28.5" r="2.2" fill="#18181b" />
          {/* Tired under-eye bags for Karim after Statics! */}
          {variant === 'karim' && (
            <>
              <rect x="21" y="24.5" width="10" height="8" rx="3" stroke="#1e293b" strokeWidth="1.6" fill="rgba(255,255,255,0.12)" />
              <rect x="33" y="24.5" width="10" height="8" rx="3" stroke="#1e293b" strokeWidth="1.6" fill="rgba(255,255,255,0.12)" />
              <line x1="31" y1="28" x2="33" y2="28" stroke="#1e293b" strokeWidth="1.5" />
            </>
          )}
        </>
      )}

      {/* Eyebrows */}
      {!isSleeping && isAngry && (
        <>
          <line x1="22" y1="23" x2="29" y2="25.5" stroke="#18181b" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="42" y1="23" x2="35" y2="25.5" stroke="#18181b" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {!isSleeping && !isAngry && (
        <>
          <line x1="23" y1="24" x2="29" y2="24" stroke="#18181b" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="35" y1="24" x2="41" y2="24" stroke="#18181b" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}

      {/* Mustache for Driver / Kabini / Exact Changer */}
      {(variant === 'driver' || variant === 'big_bill_kabini' || variant === 'exact_changer') && (
        <path
          d="M25 34.5C28 32.5 36 32.5 39 34.5C36 36 28 36 25 34.5Z"
          fill={variant === 'exact_changer' ? '#52525b' : '#18181b'}
        />
      )}

      {/* Mouth */}
      {isSleeping ? (
        <circle cx="32" cy="36.5" r="2.2" fill="#7c2d12" />
      ) : isAngry ? (
        <path d="M27 38.5Q32 34.5 37 38.5" stroke="#7f1d1d" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      ) : isHappy ? (
        <path d="M26 35.5Q32 41 38 35.5" stroke="#18181b" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      ) : (
        <path d="M28 36.5Q32 38 36 36.5" stroke="#18181b" strokeWidth="2" strokeLinecap="round" fill="none" />
      )}

      {/* Sweat drop when rushed / urgent */}
      {(mood === 'urgent' || variant === 'rushed_employee') && !isHappy && (
        <path d="M44 24C44 24 47 28 45.5 30C44 31.5 42 30 42.5 28C43 26.5 44 24 44 24Z" fill="#38bdf8" />
      )}
    </svg>
  );
};
