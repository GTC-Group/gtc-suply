"use client";

// 1. IMPORTAMOS APENAS O SUSPENSE DO REACT
import { useRef, useMemo, useEffect, Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import './DandelionField.css';

// --- CONFIGURAÇÕES DE REFINAMENTO ---
const COUNT = 500; // Aumentei levemente a quantidade para compensar a área maior
const MOUSE_RADIUS = 4.0; // (Antes era 4) Reduzido: Mouse precisa estar mais perto
const VISCOSITY = 0.97; // (Antes era 0.98) Aumentado: Movimento "manteiga", desacelera muito devagar
const MOUSE_FORCE = 0.0055; // (Antes era 0.02) Reduzido: O empurrão é agora um "sopro" suave

function Particles() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const hover = useRef(new THREE.Vector3(10000, 10000, 10000));

  const texture = useTexture("/seed-creme.png");

  const dummy = useMemo(() => new THREE.Object3D(), []);

  const particles = useMemo(() => {
    const temp = [];
    for (let i = 0; i < COUNT; i++) {
      const t = Math.random() * 100;
      const speed = 0.005 + Math.random() / 150; // Velocidade base reduzida para mais serenidade

      // AJUSTE DE POSIÇÃO INICIAL:
      // Focando mais no quadrante inferior direito, mas ainda espalhado
      // X: entre -5 (centro-esq) e 25 (muito a direita)
      const x = Math.random() * 30 - 5;
      // Y: entre -25 (muito abaixo) e 5 (centro-topo)
      const y = Math.random() * 30 - 20;

      const z = Math.random() * 10 - 5;
      const scale = 0.3 + Math.random() * 0.4; // Sementes levemente menores para delicadeza

      // Rotação inicial aleatória (leve inclinação)
      const initialRotation = (Math.random() * Math.PI) / 4 - Math.PI / 8;

      temp.push({ t, speed, x, y, z, mx: 0, my: 0, scale, initialRotation });
    }
    return temp;
  }, []);

  useFrame((state) => {
    // Salvamos a referência em uma constante local. 
    // Isso acalma o TypeScript e melhora a performance!
    const currentMesh = mesh.current;
    if (!currentMesh) return;

    const { x: mouseX, y: mouseY } = state.pointer;
    // Ajuste de sensibilidade do tracking do mouse
    hover.current.set(mouseX * 14, mouseY * 14, 0);

    particles.forEach((particle, i) => {
      // 1. Movimento Constante (Vento)
      particle.t += particle.speed;

      // LÓGICA DE RESPAWN (Ciclo de vida)
      // Se subir muito (y > 12) ou for muito pra esquerda (x < -15)
      if (particle.y > 12 || particle.x < -15) {
        particle.x = 15 + Math.random() * 10;
        particle.y = -15 - Math.random() * 10;
        particle.mx = 0;
        particle.my = 0;
      }

      // Vento diagonal (Move para Esquerda e para Cima)
      let newX = particle.x - particle.speed * 1.2;
      let newY = particle.y + particle.speed;

      // 2. Física do Mouse (Interação Suave)
      const particlePos = new THREE.Vector3(newX, newY, 0);
      const dist = particlePos.distanceTo(hover.current);

      if (dist < MOUSE_RADIUS) {
        const repulsionForce = hover.current
          .clone()
          .sub(particlePos)
          .normalize()
          .multiplyScalar(-1);

        particle.mx += repulsionForce.x * MOUSE_FORCE;
        particle.my += repulsionForce.y * MOUSE_FORCE;
      }

      particle.mx *= VISCOSITY;
      particle.my *= VISCOSITY;

      particle.x = newX + particle.mx;
      particle.y = newY + particle.my;

      dummy.position.set(particle.x, particle.y, particle.z);
      dummy.scale.set(particle.scale, particle.scale, particle.scale);

      dummy.rotation.z =
        particle.initialRotation +
        Math.sin(state.clock.elapsedTime * 0.5 + i) * 0.05;

      dummy.updateMatrix();
      
      // Utilizamos a constante garantida pelo TypeScript
      currentMesh.setMatrixAt(i, dummy.matrix);
    });

    // Utilizamos a constante garantida pelo TypeScript
    currentMesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={texture}
        transparent
        alphaTest={0.01}
        depthWrite={false}
      />
    </instancedMesh>
  );
}

// --- NOVO COMPONENTE: POEIRA MÁGICA (DUST) ---
function Dust() {
  const count = 2000; // Quantidade de micro-partículas
  const pointsRef = useRef<THREE.Points>(null);

  // Gera as posições iniciais de forma aleatória espalhadas pelo espaço
  const positions = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 40;     // X
      pos[i * 3 + 1] = (Math.random() - 0.5) * 40; // Y
      pos[i * 3 + 2] = (Math.random() - 0.5) * 20; // Z (Profundidade)
    }
    return pos;
  }, [count]);

  useFrame(() => {
    if (!pointsRef.current) return;
    const array = pointsRef.current.geometry.attributes.position.array as Float32Array;
    
    for (let i = 0; i < count; i++) {
      // Movimento do vento (segue a mesma direção dos dentes de leão, mas mais lento/errático)
      array[i * 3] -= 0.005; // Vai para a esquerda
      array[i * 3 + 1] += 0.005; // Vai para cima

      // Se sair da tela, recria no canto inferior direito
      if (array[i * 3] < -20 || array[i * 3 + 1] > 20) {
        array[i * 3] = 20 + Math.random() * 5;
        array[i * 3 + 1] = -20 - Math.random() * 5;
      }
    }
    pointsRef.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
      <points ref={pointsRef}>
        <bufferGeometry>
          {/* Passamos o array e o tamanho do eixo (3) diretamente para o construtor usando 'args' */}
          <bufferAttribute
            attach="attributes-position"
            args={[positions, 3]}
          />
        </bufferGeometry>
        {/* O tom creme do seu site, um pouco opaco para não roubar a atenção */}
      <pointsMaterial
        size={0.04}
        color="#C6B9AD"
        transparent
        opacity={0.3}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}
// ----------------------------------------------

export default function DandelionScene() {
  return (
    // Fundo azul estático, super elegante e limpo (#202945)
    <div className="dandelion-container">
      
      {/* Camada de Ruído Animada (Cinematic Film Grain) */}
      <div 
        className="dandelion-grain"
        style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.85%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E')" }}
      ></div>

      {/* Mantivemos sua configuração original de eventSource que escuta o mouse em toda a tela! */}
      <Canvas 
        camera={{ position: [0, 0, 15], fov: 50 }} 
        className="dandelion-canvas"
        eventSource={typeof window !== 'undefined' ? document.body : undefined}
        eventPrefix="client"
      >
        <fog attach="fog" args={["#202945", 10, 25]} />
        
        <Dust />
        
        {/* 2. O SEGREDO QUE EVITA A TELA QUEBRAR NO F5: Envolver apenas as partículas em Suspense */}
        <Suspense fallback={null}>
          <Particles />
        </Suspense>
      </Canvas>
    </div>
  );
}