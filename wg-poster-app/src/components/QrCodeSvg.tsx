import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

interface QrCodeSvgProps {
  value: string
  size?: number
  className?: string
  label?: string
}

export function QrCodeSvg({
  value,
  size = 76,
  className = '',
  label = 'QR Code',
}: QrCodeSvgProps) {
  const [svgMarkup, setSvgMarkup] = useState<string>('')

  useEffect(() => {
    let active = true
    QRCode.toString(value, {
      type: 'svg',
      margin: 1,
      width: size,
      color: { dark: '#1C1917', light: '#FFFFFF' },
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg)
      })
      .catch(() => {
        if (active) setSvgMarkup('')
      })
    return () => {
      active = false
    }
  }, [value, size])

  if (!svgMarkup) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded border border-stone-300 bg-stone-100 ${className}`}
        aria-label={label}
      />
    )
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`overflow-hidden rounded bg-white [&_svg]:h-full [&_svg]:w-full ${className}`}
      aria-label={label}
      // Safe: generated locally by qrcode library
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  )
}
