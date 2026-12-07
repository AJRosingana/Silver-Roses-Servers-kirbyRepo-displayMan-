import React from 'react';

interface KirbyCompanionProps {
  size?: number;
  facingLeft?: boolean;
  isMoving?: boolean;
  isRiding?: boolean;
}

export const KirbyCompanion: React.FC<KirbyCompanionProps> = ({
  size = 42,
  facingLeft = false,
  isMoving = false,
  isRiding = false,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="select-none pointer-events-none drop-shadow-sm"
      style={{
        transform: `${facingLeft ? 'scaleX(-1)' : 'scaleX(1)'} ${
          isMoving ? 'translateY(-1.5px)' : 'translateY(0px)'
        }`,
        transition: 'transform 120ms ease-out',
      }}
      aria-hidden="true"
    >
      {/* Feet */}
      <ellipse
        cx="22"
        cy="54"
        rx="10"
        ry="5.5"
        fill="#BE123C"
        transform={isMoving ? 'rotate(-10 22 54)' : undefined}
      />
      <ellipse
        cx="42"
        cy="54"
        rx="10"
        ry="5.5"
        fill="#E11D48"
        transform={isMoving ? 'rotate(10 42 54)' : undefined}
      />

      {/* Arms */}
      <ellipse
        cx="11"
        cy={isRiding ? '26' : '35'}
        rx="7.5"
        ry="6"
        fill="#F472B6"
        transform={isRiding ? 'rotate(-35 11 26)' : 'rotate(-18 11 35)'}
      />
      <ellipse
        cx="53"
        cy={isRiding ? '26' : '35'}
        rx="7.5"
        ry="6"
        fill="#F472B6"
        transform={isRiding ? 'rotate(35 53 26)' : 'rotate(18 53 35)'}
      />

      {/* Main Round Body */}
      <circle cx="32" cy="34" r="21" fill="#F9A8D4" stroke="#DB2777" strokeWidth="1.5" />

      {/* Subtle highlight */}
      <ellipse cx="25" cy="22" rx="7" ry="4" fill="#FCE7F3" opacity="0.7" transform="rotate(-22 25 22)" />

      {/* Eyes */}
      <ellipse cx="27" cy="29" rx="2.6" ry="5.6" fill="#0F172A" />
      <ellipse cx="38" cy="29" rx="2.6" ry="5.6" fill="#0F172A" />
      <ellipse cx="27" cy="26.5" rx="1.2" ry="2.1" fill="#FFFFFF" />
      <ellipse cx="38" cy="26.5" rx="1.2" ry="2.1" fill="#FFFFFF" />
      <ellipse cx="27" cy="32.5" rx="1.3" ry="1.2" fill="#3B82F6" />
      <ellipse cx="38" cy="32.5" rx="1.3" ry="1.2" fill="#3B82F6" />

      {/* Rosy Cheeks */}
      <ellipse cx="20.5" cy="35.5" rx="4" ry="2.2" fill="#FB7185" opacity="0.75" />
      <ellipse cx="44.5" cy="35.5" rx="4" ry="2.2" fill="#FB7185" opacity="0.75" />

      {/* Smile */}
      <path
        d={isRiding ? 'M29.5 36.5C30.8 40 34.2 40 35.5 36.5' : 'M30 37.5C31.2 39.2 33.8 39.2 35 37.5'}
        stroke="#881337"
        strokeWidth="2"
        strokeLinecap="round"
        fill={isRiding ? '#FB7185' : 'none'}
      />
    </svg>
  );
};
