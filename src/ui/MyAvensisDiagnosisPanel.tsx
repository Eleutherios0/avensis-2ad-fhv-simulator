import React, { useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Fuel,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Stethoscope,
  Wind,
  Wrench,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';

interface MyAvensisDiagnosisPanelProps {
  onCloseDrawer?: () => void;
}

interface PartOrderItem {
  priority: string;
  priorityClass: 'p1' | 'p2' | 'p3';
  name: string;
  oemCode: string;
  altCodes: string;
  note: string;
}

const PARTS_TO_BUY: PartOrderItem[] = [
  {
    priority: '#1 TƏCİLİ',
    priorityClass: 'p1',
    name: 'Denso SCV Klapanı (Suction Control Valve)',
    oemCode: '04226-26020',
    altCodes: 'Denso: 294200-0300 (DCRS301370) • Kross: 04226-0L030',
    note: 'Mütləq orijinal Denso al. Almazdan əvvəl köhnə SCV-nin uzun/qısa tipini və VIN-i (SB1EB56L50E056151) yoxlat. Dəyişəndən sonra Techstream-də Supply Pump Initialization et!',
  },
  {
    priority: '#1 TƏCİLİ',
    priorityClass: 'p1',
    name: 'Dizel Yanacaq Filtri (TSB Böyük Kartric)',
    oemCode: '23390-26140',
    altCodes: 'Kross: 23390-0R010 / 23390-26160 • MANN WK 8028 z',
    note: 'SCV dəyişəndə mütləq birlikdə dəyişilməlidir ki, təzə klapan kirli dizellə yenidən ilişməsin.',
  },
  {
    priority: '#2 TƏCİLİ',
    priorityClass: 'p2',
    name: 'DPNR Geniş Pipe No.1 Boru Dəsti (TSB EG-0170T)',
    oemCode: '25706-26010',
    altCodes: 'LHD geniş dəst (17mm qoza) • Əlavə: 25707-26010',
    note: '2007 iyun öncəsi dar boru (14mm qoza) hislə tutulur. Təmizlənə bilmirsə bu geniş boru ilə əvəzlənir.',
  },
  {
    priority: '#2 ŞƏRTLİ',
    priorityClass: 'p2',
    name: 'DPF Diferensial Təzyiq Sensoru',
    oemCode: '89480-20030',
    altCodes: 'Köhnə: 89480-20020 • Alt: 89480-42010 / 89480-05010',
    note: 'Əvvəl 0 RPM-də 2 şlanqı çıxarıb yoxla: açıq havada hələ də -0.8 kPa qalırsa yalnız orijinal Denso sensor al.',
  },
  {
    priority: '#3 PROFİLAKTİK',
    priorityClass: 'p3',
    name: 'EGR Metal Araqatları (Təmizlik zamanı)',
    oemCode: '25627-26020 / 25628-26020',
    altCodes: 'Alt: 25627-0R010 / 25628-0R010',
    note: 'EGR sökülüb təmizlənəndə hava/qaz qaçırmaması üçün təzə metal araqat qoyulması məsləhətdir.',
  },
];

export const MyAvensisDiagnosisPanel: React.FC<MyAvensisDiagnosisPanelProps> = ({
  onCloseDrawer,
}) => {
  const applyPreset = useSimulatorStore((s) => s.applyPreset);
  const resetHealthy = useSimulatorStore((s) => s.resetHealthy);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const setShowWagonBody = useSimulatorStore((s) => s.setShowWagonBody);
  const activePresetId = useSimulatorStore((s) => s.activePresetId);

  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
    } catch {
      setCopiedCode(null);
    }
  };

  const focusFaultIn3D = (presetId: string, camId: string) => {
    setShowWagonBody(false);
    applyPreset(presetId);
    requestCameraPreset(camId);
    onCloseDrawer?.();
  };

  const applyHealthyCompare = () => {
    resetHealthy();
    requestCameraPreset('overview');
    onCloseDrawer?.();
  };

  return (
    <div className="my-diag-root">
      {/* HEADER SUMMARY */}
      <div className="my-diag-hero">
        <div className="my-diag-hero-top">
          <span className="my-diag-badge">
            <Stethoscope size={11} /> 26 Dek 2026 Techstream Analizi
          </span>
          <span className="my-diag-km">315,233 km</span>
        </div>
        <div className="my-diag-vehicle">
          Toyota Avensis T25 Wagon • 2.2 D-CAT (2AD-FHV)
        </div>
        <div className="my-diag-vin">
          Model: <strong>ADT251L-AWFQXW</strong> • VIN:{' '}
          <strong>SB1EB56L50E056151</strong>
        </div>

        <div className="my-diag-quick-actions">
          <button
            className={`btn-mini ${activePresetId === 'my-avensis-real-case' ? 'active-orange' : ''}`}
            onClick={() => focusFaultIn3D('my-avensis-real-case', 'fuel_piezo')}
          >
            <AlertTriangle size={11} /> Real Halımı 3D-də Qoş
          </button>
          <button className="btn-mini" onClick={applyHealthyCompare}>
            <RotateCcw size={11} /> Təmirdən Sonra (Sağlam)
          </button>
        </div>
      </div>

      {/* ISSUE #1: SCV STICKING */}
      <div className="my-diag-card card-critical">
        <div className="my-diag-card-head">
          <div className="my-diag-card-title">
            <Fuel size={13} color="#f87171" />
            <span>1. Denso SCV Klapanı İlişir</span>
          </div>
          <span className="my-diag-pill pill-crit">#1 TƏCİLİ</span>
        </div>
        <p className="my-diag-text">
          <strong>Nə baş verir?</strong> Soyuq səhər tək səfərdə işə düşüb ~1 dəqiqə
          sonra sönməsi, təkrar çətin işə düşməsi və soyuqda RPM oynamasının əsas səbəbi budur.
        </p>
        <div className="my-diag-metrics">
          <div>
            <span>Boşda Hədəf Təzyiq</span>
            <strong>40,000 kPa</strong>
          </div>
          <div>
            <span>Real Çöküş (İlıq halda!)</span>
            <strong className="txt-red">20,530 kPa (-19.5 MPa)</strong>
          </div>
          <div>
            <span>Qaz verəndə (1860 rpm)</span>
            <strong className="txt-red">37,000 / 61,920 kPa</strong>
          </div>
          <div>
            <span>SCV Cərəyan Sıçrayışı</span>
            <strong>850 → 1,158 mA</strong>
          </div>
        </div>
        <p className="my-diag-explain">
          <strong>Niyə ilıq havada hiss olunmadı?</strong> 36–53°C-də 20.5 MPa hələ sönmə
          həddindən (~15–18 MPa) azca yuxarı olduğu üçün ECU bunu kompensasiya edir. Səhər
          soyuq qatı dizeldə isə eyni ilişmə təzyiqi 15 MPa-dan aşağı salıb mühərriki söndürür.
        </p>
        <button
          className="my-diag-3d-btn"
          onClick={() => focusFaultIn3D('sticking-scv', 'fuel_piezo')}
        >
          <Eye size={12} /> HP3 Nasos &amp; SCV İlişməsini 3D-də Gör
        </button>
      </div>

      {/* ISSUE #2: P2002 NEGATIVE DPF PRESSURE */}
      <div className="my-diag-card card-warn">
        <div className="my-diag-card-head">
          <div className="my-diag-card-title">
            <AlertTriangle size={13} color="#fb923c" />
            <span>2. P2002 — DPF Boru (Pipe No.1) / Sensor</span>
          </div>
          <span className="my-diag-pill pill-warn">#2 TƏCİLİ</span>
        </div>
        <p className="my-diag-text">
          <strong>Nə baş verir?</strong> Xətaları siləndən 150 km sonra yalnız{' '}
          <strong>P2002</strong> qayıdıb (DPF PM Block: Block, sərfiyyat{' '}
          <strong>11.1 L/100km</strong>). Yüksək dövriyyədə lampa müvəqqəti sönsə də kod yaddaşda qalır.
        </p>
        <div className="my-diag-metrics">
          <div>
            <span>0 RPM (Mühərrik Sönülü)</span>
            <strong className="txt-orange">-0.83 kPa (norma: 0.0)</strong>
          </div>
          <div>
            <span>Boşda &amp; Qaz Verəndə</span>
            <strong className="txt-orange">-0.59 → -2.83 kPa</strong>
          </div>
          <div>
            <span>Freeze Frame (Yükdə)</span>
            <strong className="txt-orange">-3.08 kPa → Block</strong>
          </div>
          <div>
            <span>Sensor Korreksiyası</span>
            <strong>+0.6 kPa (sürüşüb)</strong>
          </div>
        </div>
        <p className="my-diag-explain">
          <strong>Pulsuz 5 dəq. yoxlama:</strong> Mühərrik sönülü (açar ON) ikən sensorun 2
          rezin şlanqını çıxar. Techstream <strong>0.0 kPa</strong> göstərərsə sensor sağlamdır
          (yalnız <strong>Pipe No.1</strong> tutulub / şlanq tərsdir); yenə{' '}
          <strong>-0.8 kPa</strong> qalarsa sensor da dəyişilməlidir. <em>DPNR-i kəsmə!</em>
        </p>
        <button
          className="my-diag-3d-btn"
          onClick={() => focusFaultIn3D('tsb-pipe1-clog', 'dpnr_diff')}
        >
          <Eye size={12} /> DPNR, Pipe No.1 &amp; Sensoru 3D-də Gör
        </button>
      </div>

      {/* ISSUE #3: BATTERY CRANKING & EGR */}
      <div className="my-diag-card card-info">
        <div className="my-diag-card-head">
          <div className="my-diag-card-title">
            <BatteryCharging size={13} color="#facc15" />
            <span>3. Akkumulyator (9.3V) &amp; EGR Kanalı</span>
          </div>
          <span className="my-diag-pill pill-med">#3 ORTA</span>
        </div>
        <ul className="my-diag-list">
          <li>
            <strong>Akkumulyator:</strong> Sönülü <strong>11.5–11.7V</strong>, starter vuranda{' '}
            <strong className="txt-orange">9.3V</strong> (&lt;9.6V — soyuqda <code>B2799</code>{' '}
            səbəbi). Amma <strong>dinamo 13.6–14.2V — tam sağlamdır!</strong>
          </li>
          <li>
            <strong>EGR:</strong> <code>P0400</code> hələ qayıtmayıb (Monitor: Fail). 55°C-də{' '}
            <code>MAF</code> <strong>5.54–6.03 g/s</strong>-ə düşür — klapan sağlamdır, vaxt
            olanda sadəcə hisdən təmizlətmək kifayətdir.
          </li>
          <li>
            <strong>Digər kiçik kodlar:</strong> <code>C1201</code> (ABS/VSC) yalnız{' '}
            <code>P2002</code>-nin əks-sədasıdır; <code>B2780</code> zərərsiz açar mikrodüyməsidir.
          </li>
        </ul>
        <div className="my-diag-btn-split">
          <button
            className="my-diag-3d-btn"
            onClick={() => focusFaultIn3D('egr-passage-clog', 'intake_egr')}
          >
            <Wind size={12} /> EGR-i 3D-də Gör
          </button>
          <button
            className="my-diag-3d-btn"
            onClick={() => {
              setShowWagonBody(false);
              requestCameraPreset('charging');
              onCloseDrawer?.();
            }}
          >
            <BatteryCharging size={12} /> Akkum./Dinamo
          </button>
        </div>
      </div>

      {/* CONFIRMED HEALTHY */}
      <div className="my-diag-card card-ok">
        <div className="my-diag-card-head">
          <div className="my-diag-card-title">
            <ShieldCheck size={13} color="#4ade80" />
            <span>Tam Sağlam Təsdiqlənənlər (Pul Xərcləmə!)</span>
          </div>
        </div>
        <div className="my-diag-ok-grid">
          <span>
            <CheckCircle2 size={11} /> 4× Piezo İnjektor (-0.8 / +0.4 / +1.2 / -0.8)
          </span>
          <span>
            <CheckCircle2 size={11} /> 5-ci D-CAT İnjektor (FB 1.17 &lt; 1.4)
          </span>
          <span>
            <CheckCircle2 size={11} /> VNT Turbo (193 kPa MAP, 84.7 g/s MAF)
          </span>
          <span>
            <CheckCircle2 size={11} /> Alternator / Dinamo (13.6–14.2V)
          </span>
          <span>
            <CheckCircle2 size={11} /> Soyutma / Termostat (86°C sabit)
          </span>
          <span>
            <CheckCircle2 size={11} /> ABS / VSC / TRC (C1201 yalnız P2002-dəndir)
          </span>
        </div>
      </div>

      {/* PARTS LIST WITH OEM CODES */}
      <div className="my-diag-card card-parts">
        <div className="my-diag-card-head">
          <div className="my-diag-card-title">
            <ShoppingCart size={13} color="#38bdf8" />
            <span>Alınmalı Parçalar &amp; OEM Kodları</span>
          </div>
        </div>
        <div className="my-parts-list">
          {PARTS_TO_BUY.map((item) => (
            <div key={item.oemCode} className="my-part-row">
              <div className="my-part-top">
                <span className={`my-part-prio ${item.priorityClass}`}>{item.priority}</span>
                <strong className="my-part-name">{item.name}</strong>
              </div>
              <div className="my-part-code-row">
                <code className="my-part-code">{item.oemCode}</code>
                <button
                  className="my-copy-btn"
                  onClick={() => copyCode(item.oemCode)}
                  title="Kodu kopyala"
                >
                  {copiedCode === item.oemCode ? (
                    <>
                      <Check size={11} /> Kopyalandı
                    </>
                  ) : (
                    <>
                      <Copy size={11} /> Kopyala
                    </>
                  )}
                </button>
              </div>
              <div className="my-part-alt">{item.altCodes}</div>
              <div className="my-part-note">{item.note}</div>
            </div>
          ))}
        </div>
        <div className="my-diag-oil-tip">
          <Wrench size={12} />
          <span>
            <strong>Yağ qeydi:</strong> DPNR-i qorumaq üçün yalnız{' '}
            <strong>ACEA C2 5W-30 Low-SAPS</strong> (məs. Toyota <code>08880-83389</code>) istifadə et.
          </span>
        </div>
      </div>
    </div>
  );
};
