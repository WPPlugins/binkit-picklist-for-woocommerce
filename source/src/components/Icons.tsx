interface IconProps {
  size?: number;
  className?: string;
}

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
  className
});

/** Geometric 2x2 warehouse bin grid mark */
export function BrandMarkIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="2" y="2" width="5" height="5" rx="1" />
      <rect x="9" y="2" width="5" height="5" rx="1" />
      <rect x="2" y="9" width="5" height="5" rx="1" />
      <path d="M9.5 11.5L11 13L14 10" />
    </svg>
  );
}

export function SearchIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L13.5 13.5" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 6L8 10L12 6" />
    </svg>
  );
}

export function CloseIcon({ size = 15, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 4L12 12M12 4L4 12" />
    </svg>
  );
}

export function DownloadIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M8 2.5V10M8 10L5 7M8 10L11 7M2.5 12.5H13.5" />
    </svg>
  );
}

export function PrinterIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4.5 5V2.5H11.5V5" />
      <rect x="2.5" y="5" width="11" height="5.5" rx="1" />
      <path d="M4.5 9V13.5H11.5V9" />
    </svg>
  );
}

export function CheckCircleIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="8" cy="8" r="6" />
      <path d="M5.5 8L7.2 9.7L10.8 6.2" />
    </svg>
  );
}

export function AlertIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M8 2.2L14 13H2L8 2.2Z" />
      <path d="M8 6.5V9.3M8 11.3H8.01" />
    </svg>
  );
}

export function SunIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1.5V3M8 13V14.5M1.5 8H3M13 8H14.5M3.4 3.4L4.5 4.5M11.5 11.5L12.6 12.6M12.6 3.4L11.5 4.5M4.5 11.5L3.4 12.6" />
    </svg>
  );
}

export function MoonIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12.5 10.2A5 5 0 0 1 5.8 3.5A5.5 5.5 0 1 0 12.5 10.2Z" />
    </svg>
  );
}

export function BookIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M2.5 3.5H6.5A1.5 1.5 0 0 1 8 5V13A1.5 1.5 0 0 0 6.5 11.5H2.5V3.5Z" />
      <path d="M13.5 3.5H9.5A1.5 1.5 0 0 0 8 5V13A1.5 1.5 0 0 1 9.5 11.5H13.5V3.5Z" />
    </svg>
  );
}

export function UploadIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M8 10.5V3M8 3L5 6M8 3L11 6M2.5 12.5H13.5" />
    </svg>
  );
}

export function BoxEmptyIcon({ size = 28, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M2.5 5.2L8 2.2L13.5 5.2V10.8L8 13.8L2.5 10.8V5.2Z" />
      <path d="M2.5 5.2L8 8.2L13.5 5.2M8 8.2V13.8" />
    </svg>
  );
}
