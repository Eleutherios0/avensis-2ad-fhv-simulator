import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import {
  AXLE_Y,
  FRONT_AXLE_Z,
  GROUND_Y,
  REAR_AXLE_Z,
  SCALE_M_TO_SCENE,
  TRACK_HALF,
  WHEELBASE,
} from '../data/dimensions';

const MID_Z = (FRONT_AXLE_Z + REAR_AXLE_Z) * 0.5; // -14.05
const ROAD_LEN = 148;
const ROAD_WIDTH = 28;
const STRIPE_COUNT = 22;
const STRIPE_SPACING = 6.5; // 65 cm dashed markings repeating seamlessly
const POST_COUNT = 16;
const POST_SPACING = 9.0;
const WEATHER_PARTICLE_COUNT = 110;
const WEATHER_DUMMY = new THREE.Object3D();

/**
 * Zero-GC Instanced 3D Rain Streaks & Drifting Snowflakes coupled to live vehicle road speed!
 */
const WeatherPrecipitation: React.FC<{ mode: 'wet' | 'snow' }> = ({ mode }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: WEATHER_PARTICLE_COUNT }, (_, i) => ({
        x: ((i * 73.1) % 34) - 17,
        yOffset: (i * 19.7) % 16,
        zOffset: ((i * 41.3) % 72) - 36,
        speedMul: 0.82 + ((i * 13) % 35) * 0.01,
        swayPhase: (i * 2.3) % (Math.PI * 2),
      })),
    []
  );

  const geo = useMemo(() => new THREE.CylinderGeometry(0.032, 0.032, 1.0, 5), []);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();
    const speedMps = liveSim.runtime.vehicleSpeedMps;
    const isRain = mode === 'wet';
    const fallSpeed = isRain ? 26 : 4.2;
    const windBack = speedMps * (isRain ? 0.55 : 0.35);

    for (let i = 0; i < WEATHER_PARTICLE_COUNT; i++) {
      const s = seeds[i];
      const y = 14.5 - (((t * fallSpeed * s.speedMul + s.yOffset) % 16 + 16) % 16);
      const rawZ = s.zOffset - t * windBack;
      const z = ((((rawZ + 36) % 72) + 72) % 72) - 36;
      const swayX = isRain ? 0 : Math.sin(t * 1.8 + s.swayPhase) * 0.65;

      WEATHER_DUMMY.position.set(s.x + swayX, y, z);
      if (isRain) {
        const tilt = Math.atan2(-windBack, -fallSpeed);
        WEATHER_DUMMY.rotation.set(tilt * 0.65, 0, 0);
        WEATHER_DUMMY.scale.set(0.65, 0.95 + Math.min(1.4, Math.abs(speedMps) * 0.03), 0.65);
      } else {
        WEATHER_DUMMY.rotation.set(t * 0.9 + s.swayPhase, t * 0.7, 0);
        WEATHER_DUMMY.scale.set(2.4, 0.14, 2.4);
      }
      WEATHER_DUMMY.updateMatrix();
      mesh.setMatrixAt(i, WEATHER_DUMMY.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[geo, undefined, WEATHER_PARTICLE_COUNT]} frustumCulled={false}>
      <meshBasicMaterial
        color={mode === 'wet' ? '#7dd3fc' : '#f8fafc'}
        transparent
        opacity={mode === 'wet' ? 0.36 : 0.72}
        depthWrite={false}
      />
    </instancedMesh>
  );
};

/**
 * Horizontal World-Space Reference Datum (stays strictly LEVEL so the user immediately sees
 * the exact uphill/downhill angle when the road & Avensis tilt on Yoxuş / Eniş!).
 */
export const WorldLevelReference: React.FC = React.memo(() => {
  const showRoadSurface = useSimulatorStore((s) => s.showRoadSurface);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const gradePct = useSimulatorStore((s) => s.telemetry.roadGradePct);
  const gradeRad = useSimulatorStore((s) => s.telemetry.roadGradeRad);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);

  const levelLineGeo = useMemo(() => {
    const pts = [
      new THREE.Vector3(14.4, GROUND_Y, FRONT_AXLE_Z + 18),
      new THREE.Vector3(14.4, GROUND_Y, REAR_AXLE_Z - 18),
    ];
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);

  if (!showRoadSurface) {
    return <gridHelper args={[72, 36, '#1e3a5f', '#0f1b2b']} position={[0, GROUND_Y, MID_Z]} />;
  }

  const gradeDeg = (gradeRad * 180) / Math.PI;
  const hasSlope = Math.abs(gradePct) >= 0.5;

  return (
    <group>
      {/* Subtle flat horizontal reference horizon grid underneath the tilting road */}
      <gridHelper args={[120, 40, '#172a45', '#0b1422']} position={[0, GROUND_Y - 1.35, MID_Z]} />

      {/* Crisp Horizontal 0° Datum Line beside the car so slope tilt is unmistakably clear */}
      {hasSlope && (
        <lineSegments geometry={levelLineGeo}>
          <lineBasicMaterial color="#38bdf8" transparent opacity={0.55} />
        </lineSegments>
      )}

      {/* Clear 3D Slope Angle Badge when on Uphill (Yoxuş) or Downhill (Eniş) */}
      {hasSlope && show3DBadges && !activeMicroCutaway && (
        <Html
          position={[14.4, GROUND_Y + 2.2, MID_Z]}
          center
          zIndexRange={[4, 0]}
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          <div
            style={{
              background: gradePct > 0 ? 'rgba(154, 52, 18, 0.94)' : 'rgba(14, 116, 144, 0.94)',
              border: `1.5px solid ${gradePct > 0 ? '#fb923c' : '#38bdf8'}`,
              color: '#f8fafc',
              padding: '4px 10px',
              borderRadius: '7px',
              fontSize: '11px',
              fontWeight: 800,
              fontFamily: 'Consolas, monospace',
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 14px rgba(0,0,0,0.65)',
            }}
          >
            {gradePct > 0
              ? `↗ YOXUŞ +${gradePct}% (${gradeDeg.toFixed(1)}°) • Çəki arxaya sürüşür`
              : `↘ ENİŞ ${gradePct}% (${gradeDeg.toFixed(1)}°) • Çəki ön oxa düşür`}
          </div>
        </Html>
      )}
    </group>
  );
});

/**
 * 3D Moving Asphalt Road + Curbs + Repeating Lane Stripes & Roadside Posts
 * Mounted inside the slope-tilted world frame at exact tire contact height (Y = GROUND_Y).
 * Scrolls smoothly backward at the exact 1:1 linear wheel speed!
 */
export const TiltedMovingRoad: React.FC = () => {
  const showRoadSurface = useSimulatorStore((s) => s.showRoadSurface);
  const roadSurface = useSimulatorStore((s) => s.controls.roadSurface ?? 'dry');
  const stripesGroupRef = useRef<THREE.Group>(null);
  const postsGroupRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    const asphaltDeck = new THREE.BoxGeometry(ROAD_WIDTH, 0.42, ROAD_LEN);
    const roadEdgeStrip = new THREE.BoxGeometry(0.28, 0.03, ROAD_LEN);
    const curbBlock = new THREE.BoxGeometry(0.75, 0.34, ROAD_LEN);
    const centerDash = new THREE.BoxGeometry(0.32, 0.03, 2.8);
    const crossJoint = new THREE.BoxGeometry(ROAD_WIDTH - 2.2, 0.015, 0.09);
    const postStem = new THREE.CylinderGeometry(0.09, 0.11, 2.1, 8);
    const postReflector = new THREE.BoxGeometry(0.22, 0.34, 0.22);
    return {
      asphaltDeck,
      roadEdgeStrip,
      curbBlock,
      centerDash,
      crossJoint,
      postStem,
      postReflector,
    };
  }, []);

  useFrame(() => {
    // Lock scrolling speed 1:1 with exact tire circumference travel + subtle yaw angle feedback when cornering!
    const travelUnits = liveSim.telemetry.roadTravelM * SCALE_M_TO_SCENE;
    const st = liveSim.telemetry.steering;
    if (stripesGroupRef.current) {
      // Positive travel (forward driving along +Z) moves road markings toward -Z!
      const offsetZ = -(((travelUnits % STRIPE_SPACING) + STRIPE_SPACING) % STRIPE_SPACING);
      stripesGroupRef.current.position.z = offsetZ;
      const targetRoadYaw = THREE.MathUtils.clamp(-(st?.steerLeftRad + st?.steerRightRad) * 0.08, -0.075, 0.075);
      stripesGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        stripesGroupRef.current.rotation.y,
        Math.abs(liveSim.runtime.vehicleSpeedMps) > 0.2 ? targetRoadYaw : 0,
        0.15
      );
    }
    if (postsGroupRef.current) {
      const offsetPostZ = -(((travelUnits % POST_SPACING) + POST_SPACING) % POST_SPACING);
      postsGroupRef.current.position.z = offsetPostZ;
    }
  });

  if (!showRoadSurface) return null;

  const deckColor = roadSurface === 'snow' ? '#64748b' : roadSurface === 'wet' ? '#0b121c' : '#121822';
  const deckRoughness = roadSurface === 'wet' ? 0.18 : roadSurface === 'snow' ? 0.36 : 0.92;
  const deckMetalness = roadSurface === 'wet' ? 0.54 : roadSurface === 'snow' ? 0.16 : 0.08;

  return (
    <group position={[0, GROUND_Y, MID_Z]}>
      {roadSurface !== 'dry' && <WeatherPrecipitation mode={roadSurface} />}

      {/* Main Asphalt / Wet-Mirror / Snow-Ice Road Deck (top face sits cleanly at Y = -0.02 below tire contact) */}
      <mesh geometry={geos.asphaltDeck} position={[0, -0.23, 0]}>
        <meshStandardMaterial color={deckColor} roughness={deckRoughness} metalness={deckMetalness} />
      </mesh>

      {/* Raised Concrete Side Curbs & Shoulders */}
      <mesh geometry={geos.curbBlock} position={[ROAD_WIDTH * 0.5 - 0.38, -0.02, 0]}>
        <meshStandardMaterial color="#273449" roughness={0.85} metalness={0.12} />
      </mesh>
      <mesh geometry={geos.curbBlock} position={[-ROAD_WIDTH * 0.5 + 0.38, -0.02, 0]}>
        <meshStandardMaterial color="#273449" roughness={0.85} metalness={0.12} />
      </mesh>

      {/* Continuous Solid Edge Markings (Amber/White Highway Lines) */}
      <mesh geometry={geos.roadEdgeStrip} position={[ROAD_WIDTH * 0.5 - 1.35, -0.005, 0]}>
        <meshStandardMaterial color="#f59e0b" emissive="#92400e" emissiveIntensity={0.28} roughness={0.6} />
      </mesh>
      <mesh geometry={geos.roadEdgeStrip} position={[-ROAD_WIDTH * 0.5 + 1.35, -0.005, 0]}>
        <meshStandardMaterial color="#f59e0b" emissive="#92400e" emissiveIntensity={0.28} roughness={0.6} />
      </mesh>

      {/* Scrolling Dashed Center Line & Subtle Asphalt Joints */}
      <group ref={stripesGroupRef}>
        {Array.from({ length: STRIPE_COUNT }).map((_, i) => {
          const z = (i - STRIPE_COUNT * 0.5) * STRIPE_SPACING;
          return (
            <group key={i} position={[0, -0.005, z]}>
              <mesh geometry={geos.centerDash}>
                <meshStandardMaterial color="#e2e8f0" emissive="#475569" emissiveIntensity={0.25} roughness={0.5} />
              </mesh>
              <mesh geometry={geos.crossJoint} position={[0, -0.01, 0]}>
                <meshStandardMaterial color="#1e293b" roughness={0.95} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Scrolling Roadside Guide Posts (make forward/reverse motion & hill incline immediately legible!) */}
      <group ref={postsGroupRef}>
        {Array.from({ length: POST_COUNT }).map((_, i) => {
          const z = (i - POST_COUNT * 0.5) * POST_SPACING;
          return (
            <group key={i} position={[0, 0, z]}>
              {([-1, 1] as const).map((side) => (
                <group key={side} position={[side * (ROAD_WIDTH * 0.5 - 0.35), 1.05, 0]}>
                  <mesh geometry={geos.postStem}>
                    <meshStandardMaterial color="#cbd5e1" roughness={0.55} metalness={0.2} />
                  </mesh>
                  <mesh geometry={geos.postReflector} position={[0, 0.72, 0]}>
                    <meshStandardMaterial
                      color={side === 1 ? '#fb923c' : '#f8fafc'}
                      emissive={side === 1 ? '#ea580c' : '#38bdf8'}
                      emissiveIntensity={0.55}
                    />
                  </mesh>
                </group>
              ))}
            </group>
          );
        })}
      </group>
    </group>
  );
};

/**
 * Live 3D Weight Distribution & FWD Traction Force Arrows at all 4 Wheels:
 * - Shows exact live vertical normal force (kg & %) at Front-Left, Front-Right, Rear-Left, Rear-Right tires
 * - Shows FWD green pulling arrows ONLY at Front Wheels (and red braking arrows at all 4 wheels 70/30)
 * - Visually demonstrates static 61/39 FWD balance, brake dive, acceleration squat & hill weight shift!
 */
const LoadVectorBadges: React.FC = () => {
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const frontPerWheel = Math.round(telemetry.frontAxleLoadKg * 0.5);
  const rearPerWheel = Math.round(telemetry.rearAxleLoadKg * 0.5);
  const axleX = TRACK_HALF + 1.65;
  return (
    <>
      <Html
        position={[axleX + 0.25, AXLE_Y + 3.05, FRONT_AXLE_Z]}
        center
        zIndexRange={[4, 0]}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div
          style={{
            background: 'rgba(10, 17, 29, 0.92)',
            border: '1px solid #f59e0b',
            color: '#fef3c7',
            padding: '2px 7px',
            borderRadius: '5px',
            fontSize: '9.5px',
            fontWeight: 800,
            fontFamily: 'Consolas, monospace',
            whiteSpace: 'nowrap',
            boxShadow: '0 3px 10px rgba(0,0,0,0.6)',
          }}
        >
          ÖN (FWD): {telemetry.frontAxleLoadKg}kg ({telemetry.frontWeightPct.toFixed(0)}%) • {frontPerWheel}kg/tək • {telemetry.frontSuspCompMm >= 0 ? '+' : ''}{telemetry.frontSuspCompMm.toFixed(0)}mm
        </div>
      </Html>

      <Html
        position={[axleX + 0.25, AXLE_Y + 2.65, REAR_AXLE_Z]}
        center
        zIndexRange={[4, 0]}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div
          style={{
            background: 'rgba(10, 17, 29, 0.92)',
            border: '1px solid #38bdf8',
            color: '#e0f2fe',
            padding: '2px 7px',
            borderRadius: '5px',
            fontSize: '9.5px',
            fontWeight: 800,
            fontFamily: 'Consolas, monospace',
            whiteSpace: 'nowrap',
            boxShadow: '0 3px 10px rgba(0,0,0,0.6)',
          }}
        >
          ARXA (IRS): {telemetry.rearAxleLoadKg}kg ({telemetry.rearWeightPct.toFixed(0)}%) • {rearPerWheel}kg/tək • {telemetry.rearSuspCompMm >= 0 ? '+' : ''}{telemetry.rearSuspCompMm.toFixed(0)}mm
        </div>
      </Html>

      <Html
        position={[0, GROUND_Y + 0.65, MID_Z + WHEELBASE * 0.11]}
        center
        zIndexRange={[4, 0]}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div
          style={{
            background: 'rgba(15, 23, 42, 0.9)',
            border: '1px solid #4ade80',
            color: '#dcfce7',
            padding: '2px 7px',
            borderRadius: '5px',
            fontSize: '9px',
            fontWeight: 700,
            fontFamily: 'Consolas, monospace',
            whiteSpace: 'nowrap',
          }}
        >
          CG 1,525kg • {telemetry.frontWeightPct.toFixed(0)}/{telemetry.rearWeightPct.toFixed(0)}
          {telemetry.wheelTorqueNm > 0 ? ` • Ön Tork ${telemetry.wheelTorqueNm}Nm` : ''}
        </div>
      </Html>
    </>
  );
};

export const LoadAndTorqueVectors: React.FC = React.memo(() => {
  const showLoadVectors = useSimulatorStore((s) => s.showLoadVectors);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);

  const flShaftRef = useRef<THREE.Mesh>(null);
  const frShaftRef = useRef<THREE.Mesh>(null);
  const rlShaftRef = useRef<THREE.Mesh>(null);
  const rrShaftRef = useRef<THREE.Mesh>(null);
  const flHeadRef = useRef<THREE.Mesh>(null);
  const frHeadRef = useRef<THREE.Mesh>(null);
  const rlHeadRef = useRef<THREE.Mesh>(null);
  const rrHeadRef = useRef<THREE.Mesh>(null);

  const frontDriveArrowL = useRef<THREE.Group>(null);
  const frontDriveArrowR = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    const arrowShaft = new THREE.CylinderGeometry(0.11, 0.11, 1.0, 12);
    const arrowCone = new THREE.ConeGeometry(0.28, 0.65, 14);
    const padRing = new THREE.RingGeometry(0.45, 0.72, 24);
    const driveShaft = new THREE.CylinderGeometry(0.08, 0.08, 1.0, 10);
    const driveCone = new THREE.ConeGeometry(0.22, 0.55, 12);
    return { arrowShaft, arrowCone, padRing, driveShaft, driveCone };
  }, []);

  useFrame(() => {
    if (!showLoadVectors) return;
    const tel = liveSim.telemetry;
    const st = tel.steering;
    const flKg = st ? st.flLoadKg : tel.frontAxleLoadKg * 0.5;
    const frKg = st ? st.frLoadKg : tel.frontAxleLoadKg * 0.5;
    const rlKg = st ? st.rlLoadKg : tel.rearAxleLoadKg * 0.5;
    const rrKg = st ? st.rrLoadKg : tel.rearAxleLoadKg * 0.5;

    const updateVerticalArrow = (
      shaft: THREE.Mesh | null,
      head: THREE.Mesh | null,
      loadKg: number
    ) => {
      if (!shaft || !head) return;
      const h = Math.max(1.1, loadKg / 125);
      shaft.scale.set(1, h, 1);
      shaft.position.y = h * 0.5 + 0.55;
      head.position.y = 0.35;
      const matS = shaft.material as THREE.MeshStandardMaterial;
      const matH = head.material as THREE.MeshStandardMaterial;
      const col = loadKg > 540 ? '#ef4444' : loadKg > 440 ? '#f59e0b' : loadKg > 330 ? '#38bdf8' : '#4ade80';
      matS.color.set(col);
      matS.emissive.set(col);
      matH.color.set(col);
      matH.emissive.set(col);
    };

    updateVerticalArrow(flShaftRef.current, flHeadRef.current, flKg);
    updateVerticalArrow(frShaftRef.current, frHeadRef.current, frKg);
    updateVerticalArrow(rlShaftRef.current, rlHeadRef.current, rlKg);
    updateVerticalArrow(rrShaftRef.current, rrHeadRef.current, rrKg);

    // FWD Front Tire Driving Thrust Arrows (rotate LEFT/RIGHT with exact Ackermann steer angles!)
    const wheelTq = tel.wheelTorqueNm;
    const thrustLen = Math.min(4.8, (wheelTq / 1200) * 1.45);
    const baseYaw = tel.selectedGear === -1 ? Math.PI : 0;
    if (frontDriveArrowL.current) {
      frontDriveArrowL.current.visible = thrustLen > 0.25;
      frontDriveArrowL.current.scale.set(1, 1, Math.max(0.25, thrustLen));
      frontDriveArrowL.current.rotation.y = baseYaw + (st?.steerLeftRad ?? 0);
    }
    if (frontDriveArrowR.current) {
      frontDriveArrowR.current.visible = thrustLen > 0.25;
      frontDriveArrowR.current.scale.set(1, 1, Math.max(0.25, thrustLen));
      frontDriveArrowR.current.rotation.y = baseYaw + (st?.steerRightRad ?? 0);
    }
  });

  if (!showLoadVectors) return null;

  const axleX = TRACK_HALF + 1.65;

  const renderLoadArrow = (
    key: string,
    x: number,
    z: number,
    shaftRef: React.RefObject<THREE.Mesh>,
    headRef: React.RefObject<THREE.Mesh>
  ) => (
    <group key={key} position={[x, GROUND_Y + 0.04, z]}>
      {/* Contact Patch Weight Ring */}
      <mesh geometry={geos.padRing} rotation={[-Math.PI / 2, 0, 0]}>
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.65} side={THREE.DoubleSide} />
      </mesh>
      {/* Downward Force Arrow Shaft & Cone pointing directly into the road surface */}
      <mesh ref={shaftRef} geometry={geos.arrowShaft} position={[0, 2.0, 0]}>
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.45} transparent opacity={0.85} />
      </mesh>
      <mesh ref={headRef} geometry={geos.arrowCone} position={[0, 0.35, 0]} rotation={[Math.PI, 0, 0]}>
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.55} transparent opacity={0.92} />
      </mesh>
    </group>
  );

  return (
    <group>
      {/* 4 Dynamic Vertical Wheel Load Vectors */}
      {renderLoadArrow('fl', axleX, FRONT_AXLE_Z, flShaftRef, flHeadRef)}
      {renderLoadArrow('fr', -axleX, FRONT_AXLE_Z, frShaftRef, frHeadRef)}
      {renderLoadArrow('rl', axleX, REAR_AXLE_Z, rlShaftRef, rlHeadRef)}
      {renderLoadArrow('rr', -axleX, REAR_AXLE_Z, rrShaftRef, rrHeadRef)}

      {/* FWD Pulling Thrust Vectors at Front Tires ONLY */}
      {([
        { key: 'fwd-l', x: TRACK_HALF, ref: frontDriveArrowL },
        { key: 'fwd-r', x: -TRACK_HALF, ref: frontDriveArrowR },
      ] as const).map((item) => (
        <group
          key={item.key}
          ref={item.ref}
          position={[item.x, GROUND_Y + 0.32, FRONT_AXLE_Z + 3.4]}
        >
          <mesh geometry={geos.driveShaft} position={[0, 0, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
            <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.65} />
          </mesh>
          <mesh geometry={geos.driveCone} position={[0, 0, 1.15]} rotation={[Math.PI / 2, 0, 0]}>
            <meshStandardMaterial color="#4ade80" emissive="#4ade80" emissiveIntensity={0.8} />
          </mesh>
        </group>
      ))}

      {/* Clean Compact Live Weight-Distribution & Suspension Travel Callout Pills */}
      {show3DBadges && !activeMicroCutaway && <LoadVectorBadges />}
    </group>
  );
});
