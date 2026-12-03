import React, { Component, useMemo, useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Html, Line, Stars } from '@react-three/drei';
import * as THREE from 'three';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function CoreScene({ scrollProgress = 0, theme = 'dark' }) {
  const groupRef = useRef();
  const coreRef = useRef();
  const ring1Ref = useRef();
  const ring2Ref = useRef();
  const particlesRef = useRef();

  const cyan = theme === 'dark' ? '#00f0ff' : '#008291';
  const indigo = theme === 'dark' ? '#6366f1' : '#4f46e5';
  const amber = theme === 'dark' ? '#fed639' : '#d97706';

  const orbitNodes = useMemo(
    () => [
      { pos: [2.7, 0.9, 0.6], label: 'LEADS PIPELINE', metric: 'AI SCORED', color: cyan },
      { pos: [-2.6, 1.1, -0.4], label: 'FOLLOW-UP AGENT', metric: 'AUTO CADENCE', color: indigo },
      { pos: [2.2, -1.4, -0.9], label: 'APPROVAL QUEUE', metric: 'HUMAN GATE', color: amber },
      { pos: [-2.3, -1.2, 1.1], label: 'QUERY INBOX', metric: '8 CATEGORIES', color: cyan },
    ],
    [cyan, indigo, amber]
  );

  const particlePositions = useMemo(() => {
    const count = 320;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 2.1 + (i % 7) * 0.42;
      const theta = (i / count) * Math.PI * 12;
      const y = ((i % 15) - 7) * 0.34;
      arr[i * 3] = Math.cos(theta) * r;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(theta) * r;
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = t * 0.14 + scrollProgress * Math.PI * 1.4;
      groupRef.current.rotation.x = Math.sin(scrollProgress * Math.PI) * 0.25 + state.pointer.y * 0.12;
      groupRef.current.position.x = Math.sin(scrollProgress * Math.PI * 2) * 0.45;
    }
    if (coreRef.current) {
      coreRef.current.rotation.y -= delta * 0.45;
      coreRef.current.rotation.z += delta * 0.2;
      const pulse = 1 + Math.sin(t * 2.2) * 0.04;
      coreRef.current.scale.setScalar(pulse);
    }
    if (ring1Ref.current) ring1Ref.current.rotation.z += delta * 0.3;
    if (ring2Ref.current) ring2Ref.current.rotation.x -= delta * 0.25;
    if (particlesRef.current) particlesRef.current.rotation.y += delta * 0.08;
  });

  return (
    <>
      <ambientLight intensity={theme === 'dark' ? 0.55 : 0.9} />
      <pointLight position={[6, 6, 6]} intensity={2.4} color={cyan} />
      <pointLight position={[-6, -4, -4]} intensity={1.8} color={indigo} />
      {theme === 'dark' && <Stars radius={45} depth={30} count={900} factor={2.5} fade speed={0.8} />}

      <group ref={groupRef}>
        {/* Central AI Core */}
        <mesh ref={coreRef}>
          <icosahedronGeometry args={[1.18, 2]} />
          <meshStandardMaterial
            color={cyan}
            emissive={cyan}
            emissiveIntensity={theme === 'dark' ? 0.55 : 0.25}
            wireframe
          />
        </mesh>

        {/* Inner Core Nucleus */}
        <mesh>
          <octahedronGeometry args={[0.68, 1]} />
          <meshStandardMaterial
            color={indigo}
            emissive={indigo}
            emissiveIntensity={0.65}
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>

        {/* Orbital Rings */}
        <mesh ref={ring1Ref} rotation={[Math.PI / 2.6, 0.2, 0]}>
          <torusGeometry args={[2.1, 0.016, 16, 120]} />
          <meshBasicMaterial color={cyan} transparent opacity={0.55} />
        </mesh>

        <mesh ref={ring2Ref} rotation={[-Math.PI / 3, 0.45, 0]}>
          <torusGeometry args={[2.65, 0.012, 16, 120]} />
          <meshBasicMaterial color={indigo} transparent opacity={0.45} />
        </mesh>

        {/* Data Stream Particles */}
        <points ref={particlesRef}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={particlePositions.length / 3}
              array={particlePositions}
              itemSize={3}
            />
          </bufferGeometry>
          <pointsMaterial size={0.045} color={cyan} transparent opacity={0.75} sizeAttenuation />
        </points>

        {/* Connected Module Nodes + Floating Telemetry Panels */}
        {orbitNodes.map((node, i) => (
          <group key={i}>
            <Line
              points={[[0, 0, 0], node.pos]}
              color={node.color}
              lineWidth={1}
              transparent
              opacity={0.35}
            />
            <Float speed={1.8} rotationIntensity={0.2} floatIntensity={0.4}>
              <group position={node.pos}>
                <mesh>
                  <boxGeometry args={[0.16, 0.16, 0.16]} />
                  <meshStandardMaterial color={node.color} emissive={node.color} emissiveIntensity={0.8} />
                </mesh>
                <Html distanceFactor={8} center style={{ pointerEvents: 'none' }}>
                  <div className="px-2.5 py-1.5 bg-surface-container/90 backdrop-blur-md border border-outline-variant/60 whitespace-nowrap shadow-lg">
                    <div className="text-[9px] font-mono text-primary font-bold tracking-widest">
                      {node.label}
                    </div>
                    <div className="text-[10px] font-mono text-on-surface">{node.metric}</div>
                  </div>
                </Html>
              </group>
            </Float>
          </group>
        ))}
      </group>
    </>
  );
}

function StaticFallbackCore() {
  return (
    <div className="w-full h-full flex items-center justify-center relative overflow-hidden">
      <div className="w-72 h-72 rounded-full border border-primary/40 flex items-center justify-center animate-pulse">
        <div className="w-48 h-48 rounded-full border border-secondary/50 flex items-center justify-center">
          <div className="w-24 h-24 bg-primary/15 border border-primary flex items-center justify-center font-mono text-[10px] text-primary">
            AI CORE
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OrbitCoreCanvas({ scrollProgress = 0, theme = 'dark' }) {
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [webglSupported, setWebglSupported] = useState(() => {
    if (typeof document === 'undefined') return false;
    try {
      const canvas = document.createElement('canvas');
      return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (reducedMotion || !webglSupported) {
    return <StaticFallbackCore />;
  }

  return (
    <WebGLErrorBoundary fallback={<StaticFallbackCore />}>
      <Canvas
        camera={{ position: [0, 0, 6.2], fov: 46 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true }}
      >
        <CoreScene scrollProgress={scrollProgress} theme={theme} />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
