import { useEffect, useState } from 'react';

interface LanData {
  url: string;
  qrDataUrl: string | null;
}

export default function LanInfo() {
  const [data, setData] = useState<LanData | null>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    fetch('/api/lan-info')
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) return null;

  return (
    <div className="lan-info">
      <button className="btn btn-ghost lan-toggle" onClick={() => setShow(!show)}>
        {show ? 'Hide' : 'Show'} Join QR Code
      </button>
      {show && (
        <div className="lan-details">
          {data.qrDataUrl && (
            <img src={data.qrDataUrl} alt="QR Code" className="qr-code" />
          )}
          <p className="lan-url">{data.url}</p>
          <p className="lan-hint">Scan or visit this URL on your phone</p>
        </div>
      )}
    </div>
  );
}
