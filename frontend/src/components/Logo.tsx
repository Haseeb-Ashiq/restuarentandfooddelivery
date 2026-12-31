import { mediaUrl } from '../lib/format'
import { useSettings } from '../settings/SettingsContext'

type LogoProps = {
  light?: boolean
  markOnly?: boolean
  compact?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const markSize = {
  sm: 'size-8',
  md: 'size-9',
  lg: 'size-16',
}

const wordSize = {
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-3xl',
}

export function LogoMark({ className = 'size-9' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="#1c1410" />
      <circle cx="32" cy="32" r="28.2" fill="none" stroke="#e7c27a" strokeWidth="1.6" />
      <ellipse cx="32" cy="45.2" rx="15.5" ry="3.6" fill="none" stroke="#e7c27a" strokeWidth="1.5" />
      <path d="M18.8 44.6c3.4 2.8 23 2.8 26.4 0" fill="none" stroke="#c4512c" strokeWidth="1.3" />
      <path d="M32 11.5c3.1 6.4 9.4 9.2 9.4 16.8 0 5.7-4.1 9.8-9.4 9.8s-9.4-4.1-9.4-9.8c0-7.6 6.3-10.4 9.4-16.8Z" fill="#c4512c" />
      <path d="M32 20.2c1.7 3.6 5 5.1 5 9.3 0 3.1-2.2 5.3-5 5.3s-5-2.2-5-5.3c0-4.2 3.3-5.7 5-9.3Z" fill="#e7c27a" />
      <path d="M32 26.4c.8 1.7 2.3 2.4 2.3 4.4 0 1.5-1 2.6-2.3 2.6s-2.3-1.1-2.3-2.6c0-2 1.5-2.7 2.3-4.4Z" fill="#fff4e2" />
    </svg>
  )
}

export function Logo({ light = false, markOnly = false, compact = false, size = 'md', className = '' }: LogoProps) {
  const { settings } = useSettings()
  const photo = mediaUrl(settings.logoUrl)
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      {photo ? (
        <img className={`${markSize[size]} rounded-full object-cover`} src={photo} alt="" />
      ) : (
        <LogoMark className={markSize[size]} />
      )}
      {!markOnly && (
        <span className={`font-serif tracking-tight ${wordSize[size]} ${compact ? 'hidden sm:inline' : ''} ${light ? 'text-[#f6efe4]' : 'text-ink'}`}>
          {settings.name}
        </span>
      )}
    </span>
  )
}
