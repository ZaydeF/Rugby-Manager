// Original panoramic illustration. Stable stars, seats and lights across renders.
import { memo } from "react";
export default memo(function Stadium() {
  return (
    <svg
      className="art14"
      viewBox="0 0 900 720"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <defs>
        <linearGradient id="sky14" x2="0" y2="1">
          <stop stopColor="#071527" />
          <stop offset=".42" stopColor="#205478" />
          <stop offset=".58" stopColor="#82bbbf" />
          <stop offset=".65" stopColor="#ffbf87" />
        </linearGradient>
        <linearGradient id="turf14" x2="0" y2="1">
          <stop stopColor="#38ac94" />
          <stop offset="1" stopColor="#07323c" />
        </linearGradient>
        <radialGradient id="glow14">
          <stop stopColor="white" stopOpacity=".95" />
          <stop offset=".34" stopColor="#95e7ff" stopOpacity=".54" />
          <stop offset="1" stopColor="#68e6ff" stopOpacity="0" />
        </radialGradient>
        <pattern
          id="seats14"
          width="79"
          height="18"
          patternUnits="userSpaceOnUse"
        >
          {Array.from({ length: 38 }, (_, i) => (
            <rect
              key={i}
              x={(i * 17) % 79}
              y={(i * 47) % 17}
              width={1 + (i % 3)}
              height={1 + (i % 2)}
              fill={
                ["#509ab0", "#173955", "#86bcc6", "#ffdcaf", "#234563"][i % 5]
              }
            />
          ))}
        </pattern>
        <g id="tower14">
          <path d="M-4 0L-10 360H10L4 0" fill="#101e32" />
          <path d="M4 0L10 360" stroke="#6095af" strokeWidth="3" />
          <rect x="-69" y="-35" width="138" height="69" rx="3" fill="#162b43" />
          <ellipse rx="193" ry="138" fill="url(#glow14)" />
          {Array.from({ length: 50 }, (_, i) => (
            <rect
              key={i}
              x={(i % 10) * 13 - 63}
              y={Math.floor(i / 10) * 12 - 30}
              width="10"
              height="9"
              rx="2"
              fill="#efffff"
            />
          ))}
          <path d="M-160 2H180" stroke="#cdf8ff" opacity=".5" />
        </g>
      </defs>
      <path fill="url(#sky14)" d="M0 0H900V720H0Z" />
      {Array.from({ length: 89 }, (_, i) => (
        <circle
          key={i}
          cx={(i * i * 73) % 900}
          cy={13 + ((i * 53) % 312)}
          r={i % 3 === 0 ? 1.25 : 0.65}
          fill="white"
          opacity=".55"
        />
      ))}
      <circle cx="661" cy="373" r="67" fill="#fed7a6" />
      <path
        fill="#486883"
        d="M0 419L147 292 295 362 359 318 390 338 465 266 526 307 564 294 674 397 724 337 753 350 900 220V500H0Z"
      />
      <path
        fill="#b6ced6"
        d="M465 266l-75 72 51-31-8 21 43-35 50 14zM900 220l-114 99 68-39-6 15 52-18z"
      />
      <path
        fill="#203f58"
        d="M0 298L209 379 350 337 465 388 581 354 669 411 900 303V519H0Z"
      />
      <use href="#tower14" transform="translate(256 262) scale(.58)" />
      <path d="M0 395Q488 502 900 365V602H0" fill="#12223a" />
      <path d="M0 410Q488 517 900 380V556H0" fill="url(#seats14)" />
      <use
        href="#tower14"
        transform="translate(746 165) rotate(-8) scale(1.04)"
      />
      <path
        d="M669 191L810 188 910 675 120 675Z"
        fill="#d2ffff"
        opacity=".08"
      />
      <path fill="#071a2d" d="M900 287L508 430 543 449 900 357Z" />
      <path d="M508 430L900 287" stroke="#8ec4d8" strokeWidth="4" />
      <path fill="#0b2236" d="M489 474L900 361V567L489 516Z" />
      <path fill="url(#seats14)" d="M489 478L900 369V558L489 514Z" />
      <path d="M487 497L900 461" stroke="#0b1a2c" strokeWidth="9" />
      <path d="M489 515L900 555" stroke="var(--kit)" strokeWidth="15" />
      <path d="M0 539L485 517 900 566V720H0Z" fill="url(#turf14)" />
      {Array.from({ length: 9 }, (_, i) => (
        <path
          key={i}
          d={
            "M" +
            i * 110 +
            " 517l" +
            (i - 4) * 87 +
            " 203h104L" +
            (i * 110 + 55) +
            " 517Z"
          }
          fill="#00223a"
          opacity=".14"
        />
      ))}
      <path
        d="M0 566L482 526 900 590M0 692L900 579M678 657L257 533"
        stroke="#c0e0d9"
        strokeWidth="2"
        opacity=".74"
        fill="none"
      />
      <path
        d="M518 542V374M553 544V376M518 494L553 496"
        stroke="#e7f7fa"
        strokeWidth="4"
      />
      <path d="M518 542V509M553 544V511" stroke="var(--kit)" strokeWidth="10" />
    </svg>
  );
});
