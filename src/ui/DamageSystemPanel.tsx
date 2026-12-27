import React from 'react';
import {
  AlertTriangle,
  Cog,
  Disc,
  Flame,
  Gauge,
  RotateCcw,
  Shield,
  ShieldOff,
  Thermometer,
  Wind,
  Wrench,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';

function healthBarColor(pct: number): string {
  if (pct <= 0) return '#ef4444';
  if (pct < 35) return '#f87171';
  if (pct < 70) return '#fb923c';
  if (pct < 92) return '#facc15';
  return '#4ade80';
}

export const DamageSystemPanel: React.FC<{ onCloseDrawer?: () => void }> = ({ onCloseDrawer }) => {
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const controls = useSimulatorStore((s) => s.controls);
  const setControl = useSimulatorStore((s) => s.setControl);
  const repairAllDamage = useSimulatorStore((s) => s.repairAllDamage);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const setShowWagonBody = useSimulatorStore((s) => s.setShowWagonBody);

  const dmg = telemetry.damage;
  const anyDamaged = dmg.overallHealth < 99.9 || dmg.eventLog.length > 0;

  const parts = [
    {
      id: 'valvetrain',
      name: 'Klapanlar / Porşen / Şatun (Money Shift)',
      health: dmg.valvetrainHealth,
      icon: <Gauge size={13} />,
      extra: dmg.peakOverRevRpm > 4750 ? `Pik: ${dmg.peakOverRevRpm} RPM` : 'Limit: 4,750 RPM',
      cause: 'Yüksək sürətdə aşağı pilləyə atmaq (>4,850 RPM mexaniki hədd aşımı)',
      cam: 'cylinders',
    },
    {
      id: 'gearbox',
      name: 'EA60 6-Pilləli Şanzıman & Sinxronizator',
      health: dmg.gearboxHealth,
      icon: <Cog size={13} />,
      extra: dmg.gearboxDestroyed ? 'QIRILIB!' : `Pillə: ${telemetry.gearLabel}`,
      cause: 'Muftasız ötürmə dəyişmək və ya hərəkətdə əks pilləyə (R) atmaq',
      cam: 'gearbox_wheels',
    },
    {
      id: 'clutch',
      name: 'LuK SAC 240mm Mufta & Nazimçarx',
      health: dmg.clutchHealth,
      icon: <Flame size={13} />,
      extra: `${dmg.clutchTempC}°C ${dmg.clutchTempC > 240 ? '🔥' : ''}`,
      cause: 'Yarım mufta sürmək, yüksək pillədə qalxış, yoxuşda mufta ilə saxlamaq (>240°C)',
      cam: 'gearbox_wheels',
    },
    {
      id: 'headGasket',
      name: 'Blok, Yastıqlar & MLS Başlıq Araqatı',
      health: dmg.headGasketHealth,
      icon: <Thermometer size={13} />,
      extra: `ECT: ${telemetry.coolantTempC.toFixed(0)}°C`,
      cause: 'Soyuq mühərrikə (<50°C) yüksək qaz vermək və ya 100°C+ qızdırmaq',
      cam: 'cooling',
    },
    {
      id: 'turbo',
      name: 'IHI VNT Turbocharger',
      health: dmg.turboHealth,
      icon: <Wind size={13} />,
      extra: `Egzoz: ${telemetry.exhaustManifoldTempC.toFixed(0)}°C`,
      cause: 'Qaynar turbonu (>460°C) dərhal söndürmək və ya soyuq yağda tam boost',
      cam: 'dpnr_diff',
    },
    {
      id: 'brakes',
      name: 'Ön/Arxa Əyləc Diskləri & Nakladka',
      health: dmg.brakesHealth,
      icon: <Disc size={13} />,
      extra: `${telemetry.brakeRotorTempC}°C${dmg.brakeFadePct > 0 ? ` • -${dmg.brakeFadePct}% Fade` : ''}`,
      cause: 'Yüksək sürətdən ard-arda sərt əyləc və ya enişdə davamlı tormoz (>315°C)',
      cam: 'suspension_front',
    },
  ];

  return (
    <div className="dmg-root">
      {/* TOP CONTROL CARD */}
      <div className={`dmg-hero ${dmg.engineDestroyed || dmg.gearboxDestroyed ? 'is-broken' : ''}`}>
        <div className="dmg-hero-row">
          <div className="dmg-hero-title">
            <Wrench size={14} color={healthBarColor(dmg.overallHealth)} />
            <span>Mexaniki Zərər Sistemi</span>
          </div>
          <strong className="mono-val" style={{ color: healthBarColor(dmg.overallHealth), fontSize: 13 }}>
            {dmg.overallHealth.toFixed(0)}%
          </strong>
        </div>

        <div className="dmg-bar-track large">
          <div
            className="dmg-bar-fill"
            style={{
              width: `${dmg.overallHealth}%`,
              background: healthBarColor(dmg.overallHealth),
            }}
          />
        </div>

        <div className="dmg-action-row">
          <button
            className={`btn-mini ${controls.damageEnabled ? 'active-cyan' : ''}`}
            onClick={() => setControl('damageEnabled', !controls.damageEnabled)}
          >
            {controls.damageEnabled ? <Shield size={12} /> : <ShieldOff size={12} />}
            <span>{controls.damageEnabled ? 'Zərər: AÇIQ' : 'Zərər: BAĞLI'}</span>
          </button>

          <button
            className={`btn-mini ${anyDamaged ? 'dmg-repair-btn' : ''}`}
            onClick={() => repairAllDamage()}
          >
            <RotateCcw size={12} />
            <span>Hamısını Təmir Et</span>
          </button>
        </div>
      </div>

      {/* 6 COMPONENT HEALTH BARS */}
      <div className="dmg-parts-list">
        {parts.map((p) => {
          const col = healthBarColor(p.health);
          return (
            <div key={p.id} className={`dmg-part-card ${p.health <= 0 ? 'is-dead' : p.health < 65 ? 'is-warn' : ''}`}>
              <div className="dmg-part-head">
                <span className="dmg-part-name">
                  {p.icon} {p.name}
                </span>
                <strong className="mono-val" style={{ color: col }}>
                  {p.health.toFixed(0)}%
                </strong>
              </div>
              <div className="dmg-bar-track">
                <div className="dmg-bar-fill" style={{ width: `${p.health}%`, background: col }} />
              </div>
              <div className="dmg-part-meta">
                <span>{p.extra}</span>
                <button
                  className="dmg-cam-link"
                  onClick={() => {
                    setShowWagonBody(false);
                    requestCameraPreset(p.cam);
                    onCloseDrawer?.();
                  }}
                >
                  3D-də Bax →
                </button>
              </div>
              <div className="dmg-part-cause">{p.cause}</div>
            </div>
          );
        })}
      </div>

      {/* RECENT DAMAGE EVENT LOG */}
      <div className="dmg-log-card">
        <div className="dmg-log-head">
          <AlertTriangle size={12} color="#fb923c" />
          <span>Zərər Jurnalı (Nəyi Səhv Etdin?)</span>
        </div>
        {dmg.eventLog.length === 0 ? (
          <div className="dmg-log-empty">
            Hələ heç bir zərər yoxdur — maşın sağlam sürülür! ✅
            <br />
            <small>
              Sınamaq üçün: 120+ km/h sürətdə 2-ci pilləyə at (Money Shift), muftasız pillə dəyiş, və ya soyuq mühərrikə tam qaz ver.
            </small>
          </div>
        ) : (
          <div className="dmg-log-list">
            {dmg.eventLog.map((ev) => (
              <div key={ev.id} className={`dmg-log-item sev-${ev.severity}`}>
                <div className="dmg-log-item-top">
                  <strong>{ev.title}</strong>
                  <span className="mono-val">-{ev.damageDeltaPct.toFixed(0)}%</span>
                </div>
                <div className="dmg-log-item-detail">{ev.detail}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
