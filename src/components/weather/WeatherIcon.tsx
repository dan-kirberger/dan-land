import type { WeatherIcon as WeatherIconType } from "@/lib/integrations/weather/types";

interface WeatherIconProps {
  icon: WeatherIconType;
  className?: string;
}

export function WeatherIcon({ icon, className = "h-8 w-8" }: WeatherIconProps) {
  switch (icon) {
    case "clear-day":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" className={className}>
          <circle cx="12" cy="12" r="4.5" fill="#fbbf24" />
          <g stroke="#fbbf24" strokeWidth="1.75" strokeLinecap="round">
            <line x1="12" y1="2.5" x2="12" y2="5" />
            <line x1="12" y1="19" x2="12" y2="21.5" />
            <line x1="2.5" y1="12" x2="5" y2="12" />
            <line x1="19" y1="12" x2="21.5" y2="12" />
            <line x1="5.3" y1="5.3" x2="7.1" y2="7.1" />
            <line x1="16.9" y1="16.9" x2="18.7" y2="18.7" />
            <line x1="18.7" y1="5.3" x2="16.9" y2="7.1" />
            <line x1="7.1" y1="16.9" x2="5.3" y2="18.7" />
          </g>
        </svg>
      );
    case "clear-night":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z"
            fill="#cbd5e1"
          />
          <circle cx="17.5" cy="6.5" r="1" fill="#fde68a" />
        </svg>
      );
    case "partly-cloudy-day":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" className={className}>
          <circle cx="9.5" cy="9" r="3.5" fill="#fbbf24" />
          <g stroke="#fbbf24" strokeWidth="1.5" strokeLinecap="round">
            <line x1="9.5" y1="2.5" x2="9.5" y2="4" />
            <line x1="3.5" y1="9" x2="5" y2="9" />
            <line x1="5.2" y1="4.7" x2="6.3" y2="5.8" />
            <line x1="13.8" y1="4.7" x2="12.7" y2="5.8" />
          </g>
          <path
            d="M8.5 19h9a3.5 3.5 0 0 0 .5-6.96A4.75 4.75 0 0 0 8.7 11.2 3.25 3.25 0 0 0 8.5 19Z"
            fill="#d4d4d8"
          />
        </svg>
      );
    case "partly-cloudy-night":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M15.2 9.4A4.6 4.6 0 0 1 9.6 3.8a4.6 4.6 0 1 0 5.6 5.6Z"
            fill="#cbd5e1"
          />
          <path
            d="M8.5 19.5h9a3.5 3.5 0 0 0 .5-6.96A4.75 4.75 0 0 0 8.7 11.7a3.25 3.25 0 0 0-.2 7.8Z"
            fill="#a1a1aa"
          />
        </svg>
      );
    case "cloudy":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M7 18.5h10.5a3.75 3.75 0 0 0 .55-7.46A5.25 5.25 0 0 0 7.75 9.8 3.75 3.75 0 0 0 7 18.5Z"
            fill="#a1a1aa"
          />
        </svg>
      );
    case "fog":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M7 13.5h10.5a3.25 3.25 0 0 0 .5-6.46A4.75 4.75 0 0 0 8.6 6.2 3.25 3.25 0 0 0 7 13.5Z"
            fill="#a1a1aa"
          />
          <g stroke="#71717a" strokeWidth="1.75" strokeLinecap="round">
            <line x1="5" y1="16.5" x2="19" y2="16.5" />
            <line x1="7" y1="19.5" x2="17" y2="19.5" />
          </g>
        </svg>
      );
    case "showers":
    case "rain":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M7 14.5h10.5a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8.2 6.6 3.5 3.5 0 0 0 7 14.5Z"
            fill="#a1a1aa"
          />
          <g stroke="#38bdf8" strokeWidth="1.75" strokeLinecap="round">
            <line x1="8.5" y1="17" x2="7.5" y2="20.5" />
            <line x1="12.5" y1="17" x2="11.5" y2="20.5" />
            <line x1="16.5" y1="17" x2="15.5" y2="20.5" />
          </g>
        </svg>
      );
    case "thunderstorm":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M7 14h10.5a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8.2 6.1 3.5 3.5 0 0 0 7 14Z"
            fill="#94a3b8"
          />
          <path d="M13 13.5 9.5 18h3l-1 4 4.5-5.5h-3l1-3Z" fill="#fbbf24" />
        </svg>
      );
    case "snow":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M7 14.5h10.5a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8.2 6.6 3.5 3.5 0 0 0 7 14.5Z"
            fill="#cbd5e1"
          />
          <g fill="#bae6fd">
            <circle cx="8.5" cy="18" r="1.25" />
            <circle cx="12.5" cy="19.5" r="1.25" />
            <circle cx="16.5" cy="18" r="1.25" />
          </g>
        </svg>
      );
    case "sleet":
      return (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" className={className}>
          <path
            d="M7 14.5h10.5a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8.2 6.6 3.5 3.5 0 0 0 7 14.5Z"
            fill="#a1a1aa"
          />
          <line
            x1="9"
            y1="17"
            x2="8"
            y2="20.5"
            stroke="#38bdf8"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="12.5" cy="19" r="1.25" fill="#bae6fd" />
          <line
            x1="16.5"
            y1="17"
            x2="15.5"
            y2="20.5"
            stroke="#38bdf8"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "wind":
      return (
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="1.8"
          strokeLinecap="round"
          className={className}
        >
          <path d="M3 9h11.5a2.5 2.5 0 1 0-2.5-2.5" />
          <path d="M3 13h15a2.5 2.5 0 1 1-2.5 2.5" />
          <path d="M3 17h7.5a2 2 0 1 1-2 2" />
        </svg>
      );
  }
}
