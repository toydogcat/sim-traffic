/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Pane } from 'tweakpane';
import { Vehicle } from './Vehicle';
import type { SimConfig, SimStats } from './types';

export class Simulation {
  private container: HTMLDivElement;
  private config: SimConfig;
  private onStatsUpdate: (stats: SimStats) => void;

  // Three.js Core Objects
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private pane?: any;
  private resizeObserver!: ResizeObserver;

  // Track & Environment Meshes
  private roadMesh?: THREE.Mesh;
  private stripMesh?: THREE.Mesh;
  private gridHelper?: THREE.GridHelper;
  private directionIndicators: THREE.Group = new THREE.Group();

  // Instanced Meshes for Vehicles
  private chassisInstMesh?: THREE.InstancedMesh;
  private cabinInstMesh?: THREE.InstancedMesh;
  private wheelInstMesh?: THREE.InstancedMesh;

  // Simulation State
  private vehicles: Vehicle[] = [];
  private trackLength: number = 0;
  private isRunning: boolean = true;
  private clock: THREE.Clock = new THREE.Clock();
  private lastFlippedCar: number = -1;
  private selectedChaseId: number = 0;
  private cameraMode: 'isometric' | 'chase' | 'overhead' = 'isometric';
  private autoPerturbTimer: number = 0;

  // Constants for vehicle geometry offset
  private readonly CAR_Y_OFFSET = 0.55; // Height above road level
  private readonly WHEEL_OFFSET_Y = 0.25;

  constructor(
    container: HTMLDivElement,
    config: SimConfig,
    onStatsUpdate: (stats: SimStats) => void
  ) {
    this.container = container;
    this.config = { ...config };
    this.onStatsUpdate = onStatsUpdate;

    this.initThree();
    this.initEnvironment();
    this.initVehicles();
    this.initTweakpane();

    // Start simulation loop
    this.clock.getDelta(); // Clear lock
    this.animate();

    // Resize tracking
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  /**
   * Initializes Three.js Renderer, Scene, Camera and Controls
   */
  private initThree(): void {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0b0f19'); // Elegant modern dark navy
    this.scene.fog = new THREE.FogExp2('#0b0f19', 0.0018);

    this.camera = new THREE.PerspectiveCamera(45, width / height, 1, 1000);
    this.updateCameraIsometric();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Remove any previous canvas
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2.05; // Prevent camera clipping underwater/ground
    this.controls.minDistance = 20;
    this.controls.maxDistance = 350;

    // Ambient support
    const ambientLight = new THREE.AmbientLight('#1e293b', 1.8);
    this.scene.add(ambientLight);

    // Directional sunlight casting shadows
    const sunLight = new THREE.DirectionalLight('#ffffff', 2.2);
    sunLight.position.set(120, 180, 80);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 400;
    
    const d = 160;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    this.scene.add(sunLight);

    // Subtle warm rim light to pop highlights
    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.6);
    rimLight.position.set(-100, 50, -100);
    this.scene.add(rimLight);
  }

  /**
   * Builds the Asphalt ring road, lane splitters, and tech-styled environment
   */
  private initEnvironment(): void {
    const radius = this.config.trackRadius;
    this.trackLength = 2 * Math.PI * radius;

    // 1. Core Asphalt Road Platform
    const roadWidth = 12;
    const roadGeo = new THREE.RingGeometry(radius - roadWidth / 2, radius + roadWidth / 2, 128);
    const roadMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',       // Dark slate-grey asphalt
      roughness: 0.85,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    this.roadMesh = new THREE.Mesh(roadGeo, roadMat);
    this.roadMesh.rotation.x = -Math.PI / 2;
    this.roadMesh.position.y = 0.02; // Elevated slightly to prevent grid z-fighting
    this.roadMesh.receiveShadow = true;
    this.scene.add(this.roadMesh);

    // 2. Center Yellow Stripped Guideline
    const stripGeo = new THREE.RingGeometry(radius - 0.1, radius + 0.1, 128);
    const stripMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',       // High-visibility amber
      side: THREE.DoubleSide
    });
    this.stripMesh = new THREE.Mesh(stripGeo, stripMat);
    this.stripMesh.rotation.x = -Math.PI / 2;
    this.stripMesh.position.y = 0.04;
    this.scene.add(this.stripMesh);

    // 3. Grid Helper to establish geometric context
    this.gridHelper = new THREE.GridHelper(400, 80, '#334155', '#1e293b');
    this.gridHelper.position.y = 0;
    this.scene.add(this.gridHelper);

    // 4. Direction Travel Arrows (drawn as subtle flat shapes on the road)
    this.scene.add(this.directionIndicators);
    this.rebuildDirectionArrows();
  }

  private rebuildDirectionArrows(): void {
    // Clear old arrows and dispose their shared geometry & material
    if (this.directionIndicators.children.length > 0) {
      const firstChild = this.directionIndicators.children[0] as THREE.Mesh;
      if (firstChild.geometry) firstChild.geometry.dispose();
      if (firstChild.material) {
        if (Array.isArray(firstChild.material)) {
          firstChild.material.forEach(m => m.dispose());
        } else {
          firstChild.material.dispose();
        }
      }
      
      while (this.directionIndicators.children.length > 0) {
        const child = this.directionIndicators.children[0];
        this.scene.remove(child);
        this.directionIndicators.remove(child);
      }
    }

    const radius = this.config.trackRadius;
    const arrowCount = 8;
    const arrowGeom = new THREE.ConeGeometry(0.8, 2.4, 4);
    arrowGeom.rotateX(Math.PI / 2); // Orient arrowhead forward
    const arrowMat = new THREE.MeshBasicMaterial({ color: '#475569', transparent: true, opacity: 0.6 });

    for (let i = 0; i < arrowCount; i++) {
      const theta = (i / arrowCount) * Math.PI * 2;
      const arrowMesh = new THREE.Mesh(arrowGeom, arrowMat);
      
      const x = radius * Math.cos(theta);
      const z = radius * Math.sin(theta);
      arrowMesh.position.set(x, 0.05, z);
      
      // Orient facing the counter-clockwise tangent direction: (-sin(theta), 0, cos(theta))
      arrowMesh.rotation.y = -theta;
      this.directionIndicators.add(arrowMesh);
    }
    this.scene.add(this.directionIndicators);
  }

  /**
   * Spawns Vehicle agent instances along the track with slight noise spacing to simulate realistic flow
   */
  public initVehicles(): void {
    const count = this.config.vehicleCount;
    const radius = this.config.trackRadius;
    this.trackLength = 2 * Math.PI * radius;
    this.vehicles = [];

    // Base colors representing nice sportscar hues
    const colorSwatches = [
      '#ef4444', // Crimson
      '#f97316', // Flame Orange
      '#0ea5e9', // Blue sky
      '#8b5cf6', // Lavender Purple
      '#a855f7', // Electric Violet
      '#14b8a6', // Deep Teal
    ];

    // Uniformly distribute vehicles with +/- 12% random space noise!
    // This random deviation triggers natural phantom jams even without artificial perturbations!
    const segmentLength = this.trackLength / count;
    for (let i = 0; i < count; i++) {
      // Small random offsets in spacing to mimic natural driving variation
      const spacingNoise = (Math.random() - 0.5) * 0.28 * segmentLength;
      const initialPos = (i * segmentLength + spacingNoise + this.trackLength) % this.trackLength;
      
      // Target design speed with minor standard variance
      const speedVaryFactor = 0.8 + Math.random() * 0.35; // 80% to 115% of target speed initially
      const initialSpeed = this.config.targetSpeed * speedVaryFactor;

      const randomColor = colorSwatches[Math.floor(Math.random() * colorSwatches.length)];
      this.vehicles.push(new Vehicle(i, initialPos, initialSpeed, randomColor));
    }

    // Sort to establish immediate linear hierarchy
    this.vehicles.sort((a, b) => a.position - b.position);

    this.rebuildInstancedMeshes();
  }

  /**
   * Builds the InstancedMesh for maximum efficiency.
   * Separate instances manage:
   * 1. Vehicle Main Body (Chassis) - colorized dynamically via speed
   * 2. Cabin / Windshield - reflective dark indigo glass
   * 3. Wheels (4 wheels per-car) - styled black cylinders
   */
  private rebuildInstancedMeshes(): void {
    // Clean up old instanced meshes if they exist
    if (this.chassisInstMesh) this.scene.remove(this.chassisInstMesh);
    if (this.cabinInstMesh) this.scene.remove(this.cabinInstMesh);
    if (this.wheelInstMesh) this.scene.remove(this.wheelInstMesh);

    const count = this.config.vehicleCount;
    const carL = this.config.carLength;

    // 1. Chassis Geometry: modern round-edged low poly wedge
    const chassisGeo = new THREE.BoxGeometry(carL, 0.8, 2.0);
    const chassisMat = new THREE.MeshStandardMaterial({
      roughness: 0.15,
      metalness: 0.8,
    });
    this.chassisInstMesh = new THREE.InstancedMesh(chassisGeo, chassisMat, count);
    this.chassisInstMesh.castShadow = true;
    this.chassisInstMesh.receiveShadow = true;
    this.scene.add(this.chassisInstMesh);

    // 2. Cabin Geometry: Sleek glossy dark canopy
    const cabinGeo = new THREE.BoxGeometry(carL * 0.55, 0.58, 1.6);
    const cabinMat = new THREE.MeshStandardMaterial({
      color: '#020617',
      roughness: 0.05,
      metalness: 0.95,
    });
    this.cabinInstMesh = new THREE.InstancedMesh(cabinGeo, cabinMat, count);
    this.cabinInstMesh.castShadow = true;
    this.scene.add(this.cabinInstMesh);

    // 3. Wheel Geometry: Dark Cylinders oriented horizontally. 
    // We instantiate 4 wheels per car. Realized in a single InstancedMesh of size 4 * count
    const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.38, 8);
    wheelGeo.rotateX(Math.PI / 2); // Align cylindrical axle to run crosswards
    const wheelMat = new THREE.MeshStandardMaterial({
      color: '#090d16',
      roughness: 0.9,
      metalness: 0.1,
    });
    this.wheelInstMesh = new THREE.InstancedMesh(wheelGeo, wheelMat, count * 4);
    this.wheelInstMesh.castShadow = true;
    this.scene.add(this.wheelInstMesh);
  }

  /**
   * Sets up real-time floating UI controls linked to modern Tweakpane panel in the sidebar
   */
  private initTweakpane(): void {
    // Instantiate in isolated absolute container
    const paneContainer = document.createElement('div');
    paneContainer.id = 'tweakpane-canvas-container';
    paneContainer.className = 'absolute top-4 right-4 z-40 bg-slate-900/90 backdrop-blur border border-slate-700 rounded-lg p-2 shadow-2xl hidden md:block w-76';
    
    // Add custom header
    paneContainer.innerHTML = `
      <div class="flex items-center justify-between border-b border-slate-700/60 pb-1.5 mb-2 text-xs font-mono font-medium text-slate-400">
        <span>MICRO-SIM CONTROLLER</span>
        <button id="pane-hide-btn" class="hover:text-amber-400 transition">×</button>
      </div>
      <div id="tp-hook"></div>
    `;
    this.container.appendChild(paneContainer);

    const closeBtn = paneContainer.querySelector('#pane-hide-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        paneContainer.classList.add('hidden');
      });
    }

    const hook = paneContainer.querySelector('#tp-hook') as HTMLElement;
    this.pane = new Pane({
      container: hook,
      title: 'Tweak Parameters',
    });

    // 1. Environment Section
    const fEnv = this.pane.addFolder({ title: 'Track & Vehicles', expanded: true });
    
    fEnv.addBinding(this.config, 'vehicleCount', {
      label: 'Vehicle Count',
      min: 10,
      max: 100,
      step: 1,
    }).on('change', () => this.handleCoreReset());

    fEnv.addBinding(this.config, 'trackRadius', {
      label: 'Track Radius',
      min: 40,
      max: 160,
      step: 5,
    }).on('change', () => {
      this.rebuildTrackEnvironment();
      this.handleCoreReset();
    });

    // 2. Intelligent Driver Model (IDM) Variables
    const fIDM = this.pane.addFolder({ title: 'IDM Driver Models', expanded: true });
    
    fIDM.addBinding(this.config, 'targetSpeed', {
      label: 'Desired Speed (v0)',
      min: 8,
      max: 42,
      step: 1,
    });

    fIDM.addBinding(this.config, 'safeTimeHeadway', {
      label: 'Safe Headway (T)',
      min: 0.4,
      max: 3.5,
      step: 0.1,
    });

    fIDM.addBinding(this.config, 'maxAcceleration', {
      label: 'Max Accel (a_max)',
      min: 0.5,
      max: 5.0,
      step: 0.1,
    });

    fIDM.addBinding(this.config, 'comfortableBraking', {
      label: 'Comfort Brake (b)',
      min: 0.5,
      max: 5.0,
      step: 0.1,
    });

    fIDM.addBinding(this.config, 'minimumGap', {
      label: 'Min Stop Gap (s0)',
      min: 1.0,
      max: 8.0,
      step: 0.2,
    });

    // 3. Actions Hook
    const fAction = this.pane.addFolder({ title: 'Interventions', expanded: true });
    
    fAction.addBinding(this.config, 'autoPerturbation', {
      label: 'Auto Perturb (Loop)',
    });

    fAction.addButton({
      title: '💥 Trigger Perturbation',
    }).on('click', () => {
      this.triggerRandomPerturbation();
    });

    fAction.addButton({
      title: '🔄 Reset Positions',
    }).on('click', () => {
      this.initVehicles();
    });
  }

  /**
   * Applies modifications to Core Environment (e.g. Road Radius size)
   */
  private rebuildTrackEnvironment(): void {
    if (this.roadMesh) this.scene.remove(this.roadMesh);
    if (this.stripMesh) this.scene.remove(this.stripMesh);

    const radius = this.config.trackRadius;
    const roadWidth = 12;

    const roadGeo = new THREE.RingGeometry(radius - roadWidth / 2, radius + roadWidth / 2, 128);
    const roadMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.85,
      metalness: 0.15,
      side: THREE.DoubleSide
    });
    this.roadMesh = new THREE.Mesh(roadGeo, roadMat);
    this.roadMesh.rotation.x = -Math.PI / 2;
    this.roadMesh.position.y = 0.02;
    this.roadMesh.receiveShadow = true;
    this.scene.add(this.roadMesh);

    const stripGeo = new THREE.RingGeometry(radius - 0.1, radius + 0.1, 128);
    const stripMat = new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide });
    this.stripMesh = new THREE.Mesh(stripGeo, stripMat);
    this.stripMesh.rotation.x = -Math.PI / 2;
    this.stripMesh.position.y = 0.04;
    this.scene.add(this.stripMesh);

    this.rebuildDirectionArrows();
  }

  /**
   * Resets vehicle positioning, allocations, and speeds to fresh states
   */
  public handleCoreReset(): void {
    this.initVehicles();
  }

  /**
   * Forces a random car to decelerate immediately by 50%, initializing a shockwave flow
   */
  public triggerRandomPerturbation(): void {
    if (this.vehicles.length === 0) return;
    
    // Choose a random vehicle index, but avoid picking the same one sequentially if possible
    let targetIndex = Math.floor(Math.random() * this.vehicles.length);
    if (targetIndex === this.lastFlippedCar && this.vehicles.length > 1) {
      targetIndex = (targetIndex + 1) % this.vehicles.length;
    }
    this.lastFlippedCar = targetIndex;

    const vehicle = this.vehicles[targetIndex];
    vehicle.triggerPerturbation();
  }

  /**
   * Dynamically adjusts configuration parameters externally (e.g. from React side components)
   */
  public updateParameters(newParams: Partial<SimConfig>): void {
    const isResetRequired = 
      (newParams.vehicleCount !== undefined && newParams.vehicleCount !== this.config.vehicleCount) ||
      (newParams.trackRadius !== undefined && newParams.trackRadius !== this.config.trackRadius);

    this.config = { ...this.config, ...newParams };

    if (isResetRequired) {
      this.rebuildTrackEnvironment();
      this.handleCoreReset();
    }

    if (this.pane) {
      this.pane.importState({
        children: this.pane.exportState().children
      });
    }
  }

  /**
   * Selects camera vision style choice
   */
  public setCameraViewMode(mode: 'isometric' | 'chase' | 'overhead'): void {
    this.cameraMode = mode;
    this.controls.target.set(0, 0, 0);

    if (mode === 'isometric') {
      this.updateCameraIsometric();
    } else if (mode === 'overhead') {
      this.camera.position.set(0, 220, 0.1); // Slightly skewed down so standard up-vector functions
      this.camera.lookAt(0, 0, 0);
    } else if (mode === 'chase') {
      this.selectedChaseId = 0; // Chase the lead vehicle
    }
  }

  private updateCameraIsometric(): void {
    this.camera.position.set(130, 110, 140);
    this.camera.lookAt(0, 0, 0);
  }

  /**
   * Core requestAnimationFrame runner
   */
  private animate = (): void => {
    if (!this.isRunning) return;

    requestAnimationFrame(this.animate);

    const rawDt = this.clock.getDelta();
    // Cap DT to guard against computational step spikes during browser frame drop
    const dt = Math.min(0.04, rawDt);

    this.tickSimulationPhysics(dt);
    this.tickRenderUpdates();

    // Adjust Controls
    this.controls.update();

    // Perform rendering cycle
    this.renderer.render(this.scene, this.camera);
  };

  /**
   * Performs real autonomous micro-steps using parallel Euler integration on all vehicle agents
   */
  private tickSimulationPhysics(dt: number): void {
    const N = this.vehicles.length;
    if (N === 0) return;

    // Continuous auto perturbation generator
    if (this.config.autoPerturbation) {
      this.autoPerturbTimer += dt;
      if (this.autoPerturbTimer >= 4.0) {
        this.triggerRandomPerturbation();
        // Randomize the reset value slightly (e.g., between 0 and 1.2s) so trigger intervals vary between 2.8s and 4s
        this.autoPerturbTimer = Math.random() * 1.2;
      }
    } else {
      this.autoPerturbTimer = 0;
    }

    // Phase 1: Compute synchronous next frames for every vehicle
    const updates = Array.from({ length: N });

    // Ensure array index reflects numerical position on track
    this.vehicles.sort((a, b) => a.position - b.position);

    for (let i = 0; i < N; i++) {
      const v = this.vehicles[i];
      // Front car wrapped circularly: index i+1 wraps to index 0
      const frontV = this.vehicles[(i + 1) % N];
      
      updates[i] = v.calculateUpdate(frontV, this.trackLength, this.config, dt);
    }

    // Phase 2: Synchronously apply all coordinate transformations simultaneously
    for (let i = 0; i < N; i++) {
      const update = updates[i] as { nextPos: number; nextSpeed: number; acc: number };
      this.vehicles[i].applyUpdate(update.nextPos, update.nextSpeed, update.acc);
    }

    // Phase 3: Update Dashboard metrics periodically
    this.calculateAndEmitStats();
  }

  /**
   * Generates dynamic stats reflecting the macro characteristics of the traffic flow
   */
  private calculateAndEmitStats(): void {
    const N = this.vehicles.length;
    if (N === 0) return;

    let speedAccumulator = 0;
    let maxSpeedVal = -Infinity;
    let minSpeedVal = Infinity;
    let stoppedCount = 0;

    for (const v of this.vehicles) {
      speedAccumulator += v.speed;
      if (v.speed > maxSpeedVal) maxSpeedVal = v.speed;
      if (v.speed < minSpeedVal) minSpeedVal = v.speed;
      
      // Classify as congested if traveling under 3 m/s (equivalent)
      if (v.speed < 3.2) {
        stoppedCount++;
      }
    }

    const averageSpd = speedAccumulator / N;

    // Variance calculations
    let diffSqAcumulator = 0;
    for (const v of this.vehicles) {
      diffSqAcumulator += Math.pow(v.speed - averageSpd, 2);
    }
    const stdDev = Math.sqrt(diffSqAcumulator / N);

    // Traffic State Designation:
    // 1. High Velocity & Low StdDev -> Free Flowing
    // 2. High StdDev (high speed variance) -> Stop-And-Go (Shockwave traveling!)
    // 3. Low Average Spd & Low Variance -> Congested Gridlock
    let status: 'Free Flow' | 'Slowing' | 'Congested' | 'Stop-And-Go' = 'Free Flow';
    const congestionPercent = stoppedCount / N;

    if (congestionPercent > 0.45) {
      status = 'Congested';
    } else if (stdDev > 4.2) {
      status = 'Stop-And-Go';
    } else if (averageSpd < this.config.targetSpeed * 0.65) {
      status = 'Slowing';
    }

    this.onStatsUpdate({
      averageSpeed: Number(averageSpd.toFixed(1)),
      speedStdDev: Number(stdDev.toFixed(1)),
      trafficStatus: status,
      maxSpeedReached: Number(maxSpeedVal.toFixed(1)),
      minSpeedReached: Number(minSpeedVal.toFixed(1)),
      jamSeverity: Math.round(congestionPercent * 100)
    });
  }

  /**
   * Applies Coordinate matrix updates to vehicle instanced meshes
   */
  private tickRenderUpdates(): void {
    const N = this.vehicles.length;
    if (N === 0 || !this.chassisInstMesh || !this.cabinInstMesh || !this.wheelInstMesh) return;

    const radius = this.config.trackRadius;
    const tempMatrix = new THREE.Matrix4();
    const tempPosition = new THREE.Vector3();
    const tempRotation = new THREE.Quaternion();
    const tempScale = new THREE.Vector3(1, 1, 1);

    // Dynamic rotation alignment axis (up)
    const upAxis = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < N; i++) {
      const v = this.vehicles[i];
      
      // Circle tangent coordinate math
      // Angular coordinate theta = x / R
      const theta = v.position / radius;
      
      // Calculate world X and Z coords
      const x = radius * Math.cos(theta);
      const z = radius * Math.sin(theta);

      // Chassis position
      tempPosition.set(x, this.CAR_Y_OFFSET, z);
      
      // Orient facing travel direction (Counter-Clockwise tangent).
      // Angle offset: theta is measured counter-clockwise off the +X axis.
      // Rotating by -theta + PI aligns vehicles to drive CCW forwards!
      tempRotation.setFromAxisAngle(upAxis, -theta + Math.PI / 2);

      // 1. Position core Chassis
      tempScale.set(1, 1, 1);
      tempMatrix.compose(tempPosition, tempRotation, tempScale);
      this.chassisInstMesh.setMatrixAt(i, tempMatrix);
      
      // Dynamic Speed Color Mapping
      const speedCol = v.getDynamicColor(this.config.targetSpeed);
      this.chassisInstMesh.setColorAt(i, speedCol);

      // 2. Position Windows Cabin on Top of Chassis
      // Cabin sits offset upwards & slightly back along the local direction (-Z in local space)
      const cabinOffset = new THREE.Vector3(-0.4, 0.6 + 0.1, 0).applyQuaternion(tempRotation);
      const cabinPos = tempPosition.clone().add(cabinOffset);
      tempMatrix.compose(cabinPos, tempRotation, tempScale);
      this.cabinInstMesh.setMatrixAt(i, tempMatrix);

      // 3. Position 4 wheels (Black cylinders) placed in world space using local vehicle transformation
      const wheelOffsets = [
        new THREE.Vector3(this.config.carLength * 0.28, this.WHEEL_OFFSET_Y - this.CAR_Y_OFFSET, 1.05),  // FL
        new THREE.Vector3(this.config.carLength * 0.28, this.WHEEL_OFFSET_Y - this.CAR_Y_OFFSET, -1.05), // FR
        new THREE.Vector3(-this.config.carLength * 0.28, this.WHEEL_OFFSET_Y - this.CAR_Y_OFFSET, 1.05), // RL
        new THREE.Vector3(-this.config.carLength * 0.28, this.WHEEL_OFFSET_Y - this.CAR_Y_OFFSET, -1.05),// RR
      ];

      for (let w = 0; w < 4; w++) {
        const offsetWorld = wheelOffsets[w].clone().applyQuaternion(tempRotation);
        const wPos = tempPosition.clone().add(offsetWorld);
        
        // Spin wheels a bit proportional to vehicle travel distance
        const wheelAngle = (v.position / 0.88); // 0.88 is wheels diameter
        const spinRotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -wheelAngle);
        const compositeRotation = tempRotation.clone().multiply(spinRotation);

        tempMatrix.compose(wPos, compositeRotation, tempScale);
        
        // Set instance in sequential indexing (i * 4 + w)
        this.wheelInstMesh.setMatrixAt(i * 4 + w, tempMatrix);
      }

      // Chase car handler
      if (this.cameraMode === 'chase' && v.id === this.selectedChaseId) {
        // Position camera behind the chase car looking forward
        const camOffset = new THREE.Vector3(-14, 6, 0).applyQuaternion(tempRotation); // 14 units behind, 6 high
        const targetCamPos = tempPosition.clone().add(camOffset);
        
        this.camera.position.lerp(targetCamPos, 0.08);
        this.controls.target.lerp(tempPosition, 0.08);
      }
    }

    // Flag changes to graphics thread
    this.chassisInstMesh.instanceMatrix.needsUpdate = true;
    if (this.chassisInstMesh.instanceColor) {
      this.chassisInstMesh.instanceColor.needsUpdate = true;
    }
    
    this.cabinInstMesh.instanceMatrix.needsUpdate = true;
    this.wheelInstMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Triggers perturbation on a vehicle index
   */
  public triggerTargetPerturbation(index: number): void {
    if (index >= 0 && index < this.vehicles.length) {
      this.vehicles[index].triggerPerturbation();
    }
  }

  /**
   * Handle frame resizing keeping pixel coordinates consistent
   */
  private handleResize(): void {
    if (!this.container || !this.renderer) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  /**
   * Destroys the WebGL context, bindings, pane buffers, and intervals
   */
  public destroy(): void {
    this.isRunning = false;
    
    if (this.pane) {
      this.pane.dispose();
    }
    this.resizeObserver.disconnect();
    
    // Dispose controls
    if (this.controls) {
      this.controls.dispose();
    }
    
    // Dispose core buffers
    if (this.roadMesh) {
      this.scene.remove(this.roadMesh);
      this.roadMesh.geometry.dispose();
      if (Array.isArray(this.roadMesh.material)) {
        this.roadMesh.material.forEach(m => m.dispose());
      } else {
        this.roadMesh.material.dispose();
      }
    }

    if (this.stripMesh) {
      this.scene.remove(this.stripMesh);
      this.stripMesh.geometry.dispose();
      if (Array.isArray(this.stripMesh.material)) {
        this.stripMesh.material.forEach(m => m.dispose());
      } else {
        this.stripMesh.material.dispose();
      }
    }

    if (this.gridHelper) {
      this.scene.remove(this.gridHelper);
      this.gridHelper.geometry.dispose();
      if (Array.isArray(this.gridHelper.material)) {
        this.gridHelper.material.forEach(m => m.dispose());
      } else {
        this.gridHelper.material.dispose();
      }
    }

    // Dispose arrow resources inside directionIndicators
    if (this.directionIndicators.children.length > 0) {
      const firstChild = this.directionIndicators.children[0] as THREE.Mesh;
      if (firstChild.geometry) firstChild.geometry.dispose();
      if (firstChild.material) {
        if (Array.isArray(firstChild.material)) {
          firstChild.material.forEach(m => m.dispose());
        } else {
          firstChild.material.dispose();
        }
      }
      while (this.directionIndicators.children.length > 0) {
        this.scene.remove(this.directionIndicators.children[0]);
        this.directionIndicators.remove(this.directionIndicators.children[0]);
      }
    }

    if (this.chassisInstMesh) {
      this.scene.remove(this.chassisInstMesh);
      this.chassisInstMesh.geometry.dispose();
      (this.chassisInstMesh.material as THREE.Material).dispose();
    }

    if (this.cabinInstMesh) {
      this.scene.remove(this.cabinInstMesh);
      this.cabinInstMesh.geometry.dispose();
      (this.cabinInstMesh.material as THREE.Material).dispose();
    }

    if (this.wheelInstMesh) {
      this.scene.remove(this.wheelInstMesh);
      this.wheelInstMesh.geometry.dispose();
      (this.wheelInstMesh.material as THREE.Material).dispose();
    }

    this.renderer.dispose();
    this.container.innerHTML = '';
  }
}
