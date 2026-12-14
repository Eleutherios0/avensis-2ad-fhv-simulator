import React, { useState } from 'react';
import { Check, Copy, Globe, Smartphone, Wifi, X } from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';

const LAN_URL = 'http://192.168.3.218:5173';
const TAILSCALE_URL = 'http://100.116.3.43:5173';

export const PhoneConnectModal: React.FC = () => {
  const showPhoneModal = useSimulatorStore((s) => s.showPhoneModal);
  const setShowPhoneModal = useSimulatorStore((s) => s.setShowPhoneModal);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!showPhoneModal) return null;

  const copyUrl = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => setShowPhoneModal(false)}>
      <div className="modal-card" style={{ width: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="tag-chip tag-info">24/7 MOBİL &amp; PLANŞET GİRİŞİ</span>
            <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Smartphone size={16} /> Simulyatoru Telefonda Aç
            </h3>
          </div>
          <button className="icon-btn" onClick={() => setShowPhoneModal(false)}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="phone-url-card">
            <div className="section-mini-label">
              <Wifi size={12} /> 1. Eyni Ev Wi-Fi Şəbəkəsində (Ən Sürətli — 60 FPS)
            </div>
            <p className="helper-copy">
              Telefonun ev Wi-Fi şəbəkəsinə qoşuludursa, Chrome və ya Safari-də birbaşa bu ünvanı aç:
            </p>
            <div className="phone-url-row">
              <code>{LAN_URL}</code>
              <button className="btn-primary" onClick={() => copyUrl(LAN_URL, 'lan')}>
                {copiedKey === 'lan' ? <Check size={13} /> : <Copy size={13} />}
                {copiedKey === 'lan' ? 'Kopyalandı' : 'Kopyala'}
              </button>
            </div>
          </div>

          <div className="phone-url-card">
            <div className="section-mini-label">
              <Globe size={12} /> 2. Evdən Kənarda (4G / 5G — Tailscale ilə Hər Yerdən 24/7)
            </div>
            <p className="helper-copy">
              Maşının yanında qarajda və ya yolda olarkən telefonda <strong>Tailscale</strong> tətbiqini açıb bu ünvanla gir:
            </p>
            <div className="phone-url-row">
              <code>{TAILSCALE_URL}</code>
              <button className="btn-primary" onClick={() => copyUrl(TAILSCALE_URL, 'ts')}>
                {copiedKey === 'ts' ? <Check size={13} /> : <Copy size={13} />}
                {copiedKey === 'ts' ? 'Kopyalandı' : 'Kopyala'}
              </button>
            </div>
          </div>

          <div className="real-case-callout callout-ok">
            <strong>Ana Ekrana Tətbiq Kimi Əlavə Et (Tam Ekran 3D):</strong> Telefonda səhifəni açdıqdan sonra brauzer menyusundan{' '}
            <em>&ldquo;Add to Home Screen / Ana Ekrana Əlavə Et&rdquo;</em> seç — tam ekran tətbiq kimi açılacaq.
            <br />
            <small style={{ opacity: 0.85 }}>
              1 barmaq: 3D fırlat • 2 barmaq: yaxınlaşdır/sürüşdür • Parçaya toxun: canlı diaqnostika və &ldquo;Tək Göstər&rdquo;.
            </small>
          </div>
        </div>
      </div>
    </div>
  );
};
