import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeGraphicProps {
  token: string;
  size?: number;
}

export const QrCodeGraphic: React.FC<QrCodeGraphicProps> = ({ token, size = 132 }) => {
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toString(token, {
      type: 'svg',
      width: size,
      margin: 1,
      color: {
        dark: '#123524',
        light: '#FFFFFF',
      },
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup('');
      });
    return () => {
      active = false;
    };
  }, [token, size]);

  return (
    <div className="inline-flex flex-col items-center gap-2 p-3 bg-sol-linen border border-sol-border rounded-[var(--sol-radius-control)]">
      {svgMarkup ? (
        <div
          style={{ width: size, height: size }}
          aria-label={`رمز QR للطلب ${token}`}
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="flex items-center justify-center bg-sol-stone text-xs font-mono text-sol-muted"
        >
          QR
        </div>
      )}
      <span dir="ltr" className="font-mono text-xs font-bold text-sol-pine tabular-data select-all">
        {token}
      </span>
    </div>
  );
};
