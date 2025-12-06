import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const DoublePendulum = () => {
  const mountRef = useRef(null);
  const [isPaused, setIsPaused] = useState(false);
  const [showTrace, setShowTrace] = useState(true);
  const isPausedRef = useRef(isPaused);
  const showTraceRef = useRef(showTrace);

  // Keep refs in sync with state
  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    showTraceRef.current = showTrace;
  }, [showTrace]);
  
  useEffect(() => {
    if (!mountRef.current) return;

    const currentMount = mountRef.current; // Store reference

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);

    // Camera setup
    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    camera.position.set(10, 10, 10);
    camera.lookAt(0, 0, 0);

    // Renderer setup
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    currentMount.appendChild(renderer.domElement);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0xffffff, 1);
    pointLight.position.set(10, 10, 10);
    scene.add(pointLight);

    const pointLight2 = new THREE.PointLight(0xff6b6b, 0.5);
    pointLight2.position.set(-10, 5, -10);
    scene.add(pointLight2);

    // Ground grid
    const gridHelper = new THREE.GridHelper(20, 20, 0x444444, 0x222222);
    gridHelper.position.y = -5;
    scene.add(gridHelper);

    // Pendulum parameters
    const L1 = 4;
    const L2 = 4;
    const M1 = 1;
    const M2 = 1;
    const G = 9.81;

    // State
    let angle1 = Math.PI / 2;
    let angle2 = Math.PI / 2;
    let velocity1 = 0;
    let velocity2 = 0;

    // Origin point
    const originGeom = new THREE.SphereGeometry(0.2, 16, 16);
    const originMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const origin = new THREE.Mesh(originGeom, originMat);
    scene.add(origin);

    // First rod
    const rod1Geom = new THREE.CylinderGeometry(0.08, 0.08, L1, 8);
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x666666 });
    const rod1 = new THREE.Mesh(rod1Geom, rodMat);
    scene.add(rod1);

    // First bob
    const bob1Geom = new THREE.SphereGeometry(0.4, 32, 32);
    const bob1Mat = new THREE.MeshStandardMaterial({ 
      color: 0xff6b6b,
      emissive: 0xff6b6b,
      emissiveIntensity: 0.2
    });
    const bob1 = new THREE.Mesh(bob1Geom, bob1Mat);
    scene.add(bob1);

    // Second rod
    const rod2Geom = new THREE.CylinderGeometry(0.08, 0.08, L2, 8);
    const rod2 = new THREE.Mesh(rod2Geom, rodMat);
    scene.add(rod2);

    // Second bob
    const bob2Geom = new THREE.SphereGeometry(0.4, 32, 32);
    const bob2Mat = new THREE.MeshStandardMaterial({ 
      color: 0x4ecdc4,
      emissive: 0x4ecdc4,
      emissiveIntensity: 0.2
    });
    const bob2 = new THREE.Mesh(bob2Geom, bob2Mat);
    scene.add(bob2);

    // Trace
    const tracePoints = [];
    const maxTracePoints = 2000;
    const traceGeometry = new THREE.BufferGeometry();
    const traceMaterial = new THREE.LineBasicMaterial({ 
      vertexColors: true,
      linewidth: 2
    });
    const traceLine = new THREE.Line(traceGeometry, traceMaterial);
    scene.add(traceLine);

    // Physics calculation
    const calculateAccelerations = (th1, th2, om1, om2) => {
      const delta = th2 - th1;
      const den1 = (M1 + M2) * L1 - M2 * L1 * Math.cos(delta) * Math.cos(delta);
      const den2 = (L2 / L1) * den1;

      const acc1 = (
        M2 * L1 * om1 * om1 * Math.sin(delta) * Math.cos(delta) +
        M2 * G * Math.sin(th2) * Math.cos(delta) +
        M2 * L2 * om2 * om2 * Math.sin(delta) -
        (M1 + M2) * G * Math.sin(th1)
      ) / den1;

      const acc2 = (
        -M2 * L2 * om2 * om2 * Math.sin(delta) * Math.cos(delta) +
        (M1 + M2) * G * Math.sin(th1) * Math.cos(delta) -
        (M1 + M2) * L1 * om1 * om1 * Math.sin(delta) -
        (M1 + M2) * G * Math.sin(th2)
      ) / den2;

      return [acc1, acc2];
    };

    // Mouse controls for camera rotation
    let mouseDown = false;
    let mouseX = 0;
    let mouseY = 0;
    let cameraAngleX = 0;
    let cameraAngleY = Math.PI / 4;
    const cameraDistance = 15;

    const onMouseDown = (e) => {
      mouseDown = true;
      mouseX = e.clientX;
      mouseY = e.clientY;
    };

    const onMouseUp = () => {
      mouseDown = false;
    };

    const onMouseMove = (e) => {
      if (!mouseDown) return;
      
      const deltaX = e.clientX - mouseX;
      const deltaY = e.clientY - mouseY;
      
      cameraAngleX -= deltaX * 0.01;
      cameraAngleY -= deltaY * 0.01;
      
      cameraAngleY = Math.max(0.1, Math.min(Math.PI - 0.1, cameraAngleY));
      
      mouseX = e.clientX;
      mouseY = e.clientY;
    };

    renderer.domElement.addEventListener('mousedown', onMouseDown);
    renderer.domElement.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('mousemove', onMouseMove);

    // Animation loop
    let animationId;
    const animate = () => {
      animationId = requestAnimationFrame(animate);

      if (!isPausedRef.current) {
        const dt = 0.05;

        const [acc1, acc2] = calculateAccelerations(angle1, angle2, velocity1, velocity2);

        velocity1 += acc1 * dt;
        velocity2 += acc2 * dt;
        velocity1 *= 0.9998;
        velocity2 *= 0.9998;
        angle1 += velocity1 * dt;
        angle2 += velocity2 * dt;

        // Calculate positions
        const x1 = L1 * Math.sin(angle1);
        const y1 = -L1 * Math.cos(angle1);

        const x2 = x1 + L2 * Math.sin(angle2);
        const y2 = y1 - L2 * Math.cos(angle2);

        // Update rod1
        rod1.position.set(x1 / 2, y1 / 2, 0);
        rod1.rotation.z = angle1;

        // Update bob1
        bob1.position.set(x1, y1, 0);

        // Update rod2
        rod2.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0);
        const rod2Angle = Math.atan2(x2 - x1, -(y2 - y1));
        rod2.rotation.z = rod2Angle;

        // Update bob2
        bob2.position.set(x2, y2, 0);

        // Update trace
        if (showTraceRef.current) {
          tracePoints.push(new THREE.Vector3(x2, y2, 0));
          
          if (tracePoints.length > maxTracePoints) {
            tracePoints.shift();
          }

          const positions = new Float32Array(tracePoints.length * 3);
          const colors = new Float32Array(tracePoints.length * 3);

          for (let i = 0; i < tracePoints.length; i++) {
            positions[i * 3] = tracePoints[i].x;
            positions[i * 3 + 1] = tracePoints[i].y;
            positions[i * 3 + 2] = tracePoints[i].z;

            const ratio = i / tracePoints.length;
            const color = new THREE.Color();
            color.setHSL(0.5 + ratio * 0.3, 1.0, 0.5);
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;
          }

          traceGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
          traceGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        }
      }

      // Update camera position
      camera.position.x = cameraDistance * Math.sin(cameraAngleY) * Math.cos(cameraAngleX);
      camera.position.y = cameraDistance * Math.cos(cameraAngleY);
      camera.position.z = cameraDistance * Math.sin(cameraAngleY) * Math.sin(cameraAngleX);
      camera.lookAt(0, 0, 0);

      traceLine.visible = showTraceRef.current;
      renderer.render(scene, camera);
    };

    animate();

    // Handle resize
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    // Cleanup - FIX IS HERE
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      renderer.domElement.removeEventListener('mouseup', onMouseUp);
      renderer.domElement.removeEventListener('mousemove', onMouseMove);
      
      // Safe cleanup using the stored reference
      if (currentMount && renderer.domElement && renderer.domElement.parentNode === currentMount) {
        currentMount.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  const reset = () => {
    window.location.reload();
  };

  return (
    <div style={{ width: '100vw', height: '100vh', margin: 0, padding: 0, overflow: 'hidden' }}>
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
      
      <div style={{
        position: 'absolute',
        top: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        color: 'white',
        fontSize: '32px',
        fontWeight: 'bold',
        textShadow: '2px 2px 4px black',
        zIndex: 100,
        fontFamily: 'Arial, sans-serif'
      }}>
        3D Double Pendulum
      </div>

      <div style={{
        position: 'absolute',
        bottom: '30px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        gap: '15px',
        zIndex: 100
      }}>
        <button
          onClick={() => setIsPaused(!isPaused)}
          style={{
            padding: '15px 30px',
            fontSize: '16px',
            backgroundColor: isPaused ? '#4ecdc4' : '#ff6b6b',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 'bold',
            boxShadow: '0 4px 6px rgba(0,0,0,0.3)'
          }}
        >
          {isPaused ? 'Resume' : 'Pause'}
        </button>

        <button
          onClick={reset}
          style={{
            padding: '15px 30px',
            fontSize: '16px',
            backgroundColor: '#95a5a6',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 'bold',
            boxShadow: '0 4px 6px rgba(0,0,0,0.3)'
          }}
        >
          Reset
        </button>

        <button
          onClick={() => setShowTrace(!showTrace)}
          style={{
            padding: '15px 30px',
            fontSize: '16px',
            backgroundColor: showTrace ? '#9b59b6' : '#555',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 'bold',
            boxShadow: '0 4px 6px rgba(0,0,0,0.3)'
          }}
        >
          {showTrace ? 'Hide Trace' : 'Show Trace'}
        </button>
      </div>

      <div style={{
        position: 'absolute',
        top: '80px',
        left: '20px',
        color: 'white',
        backgroundColor: 'rgba(0,0,0,0.7)',
        padding: '15px',
        borderRadius: '8px',
        fontSize: '14px',
        zIndex: 100,
        fontFamily: 'Arial, sans-serif'
      }}>
        <strong>Controls:</strong><br/>
        Click and drag to rotate camera
      </div>
    </div>
  );
};

export default DoublePendulum;