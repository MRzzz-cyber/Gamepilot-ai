import React from "react";

// Compact anime sticker logo for header & favicon aesthetic.
export function CatLogo({ size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="catLogoSvg"
    >
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="16"
        fill="#FFD447"
        stroke="#1B1D24"
        strokeWidth="4"
      />
      {/* Cat ears */}
      <path
        d="M15 29L13 12L27 21Z"
        fill="#FFFFFF"
        stroke="#1B1D24"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M17.5 25L16.5 16.5L23.5 21.5Z" fill="#FF6B8B" />
      <path
        d="M49 29L51 12L37 21Z"
        fill="#FFFFFF"
        stroke="#1B1D24"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M46.5 25L47.5 16.5L40.5 21.5Z" fill="#FF6B8B" />
      {/* Face */}
      <ellipse
        cx="32"
        cy="37"
        rx="19"
        ry="16"
        fill="#FFFFFF"
        stroke="#1B1D24"
        strokeWidth="3.5"
      />
      {/* Tactical headset band */}
      <path
        d="M13 33C13 21 51 21 51 33"
        stroke="#25D0A6"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <rect
        x="9"
        y="30"
        width="6"
        height="11"
        rx="3"
        fill="#25D0A6"
        stroke="#1B1D24"
        strokeWidth="2.5"
      />
      <rect
        x="49"
        y="30"
        width="6"
        height="11"
        rx="3"
        fill="#25D0A6"
        stroke="#1B1D24"
        strokeWidth="2.5"
      />
      {/* Blush */}
      <ellipse cx="20" cy="41.5" rx="3.2" ry="1.8" fill="#FFB3C6" />
      <ellipse cx="44" cy="41.5" rx="3.2" ry="1.8" fill="#FFB3C6" />
      {/* Sparkling anime eyes */}
      <circle cx="24" cy="36" r="3.4" fill="#1B1D24" />
      <circle cx="25.2" cy="34.8" r="1.2" fill="#FFFFFF" />
      <circle cx="40" cy="36" r="3.4" fill="#1B1D24" />
      <circle cx="41.2" cy="34.8" r="1.2" fill="#FFFFFF" />
      {/* Cute nose & cat mouth */}
      <path
        d="M29.5 40.5L32 42.5L34.5 40.5"
        stroke="#1B1D24"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M27.5 43.2C28.8 45.2 31.2 45.2 32 43.2C32.8 45.2 35.2 45.2 36.5 43.2"
        stroke="#1B1D24"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

// Expressive illustrated anime mascot for the hero banner.
export function CatHeroMascot() {
  return (
    <svg
      viewBox="0 0 220 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="heroMascot"
      role="img"
      aria-label="比价猫吉祥物"
    >
      {/* Soft comic backdrop blob */}
      <circle cx="114" cy="108" r="76" fill="#FFE680" stroke="#1B1D24" strokeWidth="4" />
      {/* Halftone sparkles */}
      <path
        d="M36 48L40 58L50 62L40 66L36 76L32 66L22 62L32 58Z"
        fill="#FF5C7C"
        stroke="#1B1D24"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M188 42L190.5 49L197.5 51.5L190.5 54L188 61L185.5 54L178.5 51.5L185.5 49Z"
        fill="#25D0A6"
        stroke="#1B1D24"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="176" cy="146" r="5" fill="#FF5C7C" stroke="#1B1D24" strokeWidth="2.5" />
      <circle cx="44" cy="138" r="4" fill="#5B7CFA" stroke="#1B1D24" strokeWidth="2.2" />

      {/* Body / tactical scarf */}
      <path
        d="M72 174C74 142 90 132 110 132C130 132 146 142 148 174"
        fill="#25D0A6"
        stroke="#1B1D24"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M84 140C98 150 122 150 136 140"
        stroke="#1B1D24"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M100 144L94 166L108 160Z"
        fill="#FF5C7C"
        stroke="#1B1D24"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Ears */}
      <path
        d="M68 82L62 32L100 58Z"
        fill="#FFFFFF"
        stroke="#1B1D24"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M74 71L70 43L93 59Z" fill="#FF8FA3" />
      <path
        d="M152 82L158 32L120 58Z"
        fill="#FFFFFF"
        stroke="#1B1D24"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M146 71L150 43L127 59Z" fill="#FF8FA3" />

      {/* Head */}
      <ellipse
        cx="110"
        cy="98"
        rx="52"
        ry="44"
        fill="#FFFFFF"
        stroke="#1B1D24"
        strokeWidth="4"
      />

      {/* Forehead cat stripes */}
      <path d="M102 58L104 68" stroke="#1B1D24" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M110 56L110 69" stroke="#1B1D24" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M118 58L116 68" stroke="#1B1D24" strokeWidth="3.5" strokeLinecap="round" />

      {/* Tactical gaming headset */}
      <path
        d="M60 92C58 58 162 58 160 92"
        stroke="#1B1D24"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M60 92C58 58 162 58 160 92"
        stroke="#25D0A6"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <rect
        x="48"
        y="84"
        width="18"
        height="30"
        rx="9"
        fill="#FF5C7C"
        stroke="#1B1D24"
        strokeWidth="3.5"
      />
      <rect
        x="154"
        y="84"
        width="18"
        height="30"
        rx="9"
        fill="#FF5C7C"
        stroke="#1B1D24"
        strokeWidth="3.5"
      />
      {/* Mic boom */}
      <path
        d="M162 110C156 124 142 126 129 123"
        stroke="#1B1D24"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="127" cy="122.5" r="4" fill="#FFD447" stroke="#1B1D24" strokeWidth="2.5" />

      {/* Anime visor tint on left ear side */}
      <path
        d="M72 78L94 74L92 84L72 86Z"
        fill="#5B7CFA"
        stroke="#1B1D24"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Blush */}
      <ellipse cx="78" cy="111" rx="8" ry="4.5" fill="#FFC2D1" />
      <ellipse cx="142" cy="111" rx="8" ry="4.5" fill="#FFC2D1" />

      {/* Expressive eyes */}
      <ellipse cx="91" cy="99" rx="7.5" ry="9" fill="#1B1D24" />
      <circle cx="93.5" cy="95.5" r="3" fill="#FFFFFF" />
      <circle cx="88.5" cy="102.5" r="1.4" fill="#FFFFFF" />

      <ellipse cx="129" cy="99" rx="7.5" ry="9" fill="#1B1D24" />
      <circle cx="131.5" cy="95.5" r="3" fill="#FFFFFF" />
      <circle cx="126.5" cy="102.5" r="1.4" fill="#FFFFFF" />

      {/* Nose & happy smile */}
      <path
        d="M106.5 108.5L110 112L113.5 108.5Z"
        fill="#FF5C7C"
        stroke="#1B1D24"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M100 115C103 120 108 119 110 114C112 119 117 120 120 115"
        stroke="#1B1D24"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Floating ¥ price tag badge held on right */}
      <g transform="translate(154 128) rotate(12)">
        <rect
          x="0"
          y="0"
          width="48"
          height="32"
          rx="8"
          fill="#FF5C7C"
          stroke="#1B1D24"
          strokeWidth="3.5"
        />
        <circle cx="10" cy="16" r="3" fill="#FFF8F0" stroke="#1B1D24" strokeWidth="2" />
        <text
          x="29"
          y="22"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="17"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
        >
          ¥
        </text>
      </g>

      {/* Cute paw */}
      <ellipse
        cx="148"
        cy="160"
        rx="12"
        ry="10"
        fill="#FFFFFF"
        stroke="#1B1D24"
        strokeWidth="3.5"
      />
      {/* Left paw */}
      <ellipse
        cx="74"
        cy="162"
        rx="12"
        ry="10"
        fill="#FFFFFF"
        stroke="#1B1D24"
        strokeWidth="3.5"
      />
    </svg>
  );
}
