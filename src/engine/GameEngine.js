import * as THREE from 'three';
import PhysicsManager from './PhysicsManager';
import SoundManager from './SoundManager';
import InputManager from './InputManager';
import TextureGenerator from '../systems/TextureGenerator';
import MapManager from '../systems/MapManager';
import WeaponManager from '../systems/WeaponManager';
import AIManager from '../systems/AIManager';

class GameEngine {
  constructor() {
    this.container = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    
    this.initialized = false;
    this.running = false;
    this.clock = new THREE.Clock();

    // Player Movement Attributes
    this.player = {
      pos: new THREE.Vector3(0, 5, 0),
      vel: new THREE.Vector3(0, 0, 0),
      yaw: 0,
      pitch: 0,
      width: 0.5, // half-width
      height: 1.8,
      speed: 6.5,
      sprintSpeed: 10.0,
      crouchSpeed: 3.5,
      jumpForce: 10.5,
      isGrounded: false,
      isCrouching: false,
      isSprinting: false,
      isSliding: false,
      slideTime: 0,
      slideDir: new THREE.Vector3(),
      health: 100,
      maxHealth: 100,
      armor: 100,
      maxArmor: 100,
      lean: 0, // -1 (left), 0 (none), 1 (right)
      leanAmount: 0, // interpolated leaning offset
      cameraShake: new THREE.Vector3(),
      shakeIntensity: 0,
      stepDistance: 0,
      score: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      headshots: 0,
      accuracy: 0,
      shotsFired: 0,
      shotsHit: 0,
      xpEarned: 0,
      level: 1,
      xp: 0
    };

    // Lights
    this.dirLight = null;
    this.hemiLight = null;

    // Entities lists
    this.bots = [];
    this.grenades = [];
    this.particles = []; // trails, muzzle flashes, dust, smoke, shell casings, blood
    
    // React State callback
    this.onStateUpdate = null;

    // Match configurations
    this.match = {
      map: 'desert',
      mode: 'tdm',
      difficulty: 'medium',
      timeLimit: 180, // 3 minutes
      timeLeft: 180,
      scoreToWin: 25,
      playerScore: 0,
      botScore: 0,
      status: 'pregame', // pregame, playing, paused, ended
      killFeed: [],
      scoreboard: []
    };
  }

  // Initializer
  init(container, onStateUpdateCallback) {
    if (this.initialized) return;

    this.container = container;
    this.onStateUpdate = onStateUpdateCallback;

    // 1. Setup Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: false });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.0)); // capped for performance
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    
    // Clean container and append canvas
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    // 2. Setup Scene
    this.scene = new THREE.Scene();
    
    // 3. Setup Camera
    this.camera = new THREE.PerspectiveCamera(
      75, 
      this.container.clientWidth / this.container.clientHeight, 
      0.1, 
      1000
    );
    this.scene.add(this.camera);

    // 4. Initial Light rigs
    this.setupLighting();

    // 5. Initialize Managers
    InputManager.init(this.renderer.domElement);
    WeaponManager.init(this.scene, this.camera);

    // Bind triggers to input manager
    InputManager.onReload = () => WeaponManager.reload();
    InputManager.onInspect = () => WeaponManager.inspect();
    InputManager.onGrenade = () => this.throwGrenade();
    InputManager.onSwitch = (slot) => WeaponManager.switchWeapon(slot);

    // Resize handling
    window.addEventListener('resize', this.onWindowResize.bind(this));

    this.initialized = true;
    console.log('GameEngine successfully initialized.');
  }

  // Setup Dynamic Lighting based on map selection
  setupLighting() {
    // Hemisphere ambient light
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.25);
    this.hemiLight.position.set(0, 200, 0);
    this.scene.add(this.hemiLight);

    // Shadow Directional light
    this.dirLight = new THREE.DirectionalLight(0xffffff, 1.8);
    this.dirLight.position.set(40, 80, 20);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.camera.top = 60;
    this.dirLight.shadow.camera.bottom = -60;
    this.dirLight.shadow.camera.left = -60;
    this.dirLight.shadow.camera.right = 60;
    this.dirLight.shadow.camera.near = 0.1;
    this.dirLight.shadow.camera.far = 250;
    this.dirLight.shadow.mapSize.width = 1024; // optimized for performance
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);
  }

  // Window Resize
  onWindowResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // Setup dynamic skies and atmospheric properties depending on Map
  configureAtmospherics(mapType) {
    // Dynamic Skybox
    this.scene.background = null;
    let fogColor = 0xffffff;
    let fogDensity = 0.005;

    if (mapType === 'desert') {
      // Warm golden dusk sand sky
      fogColor = 0xdeb887;
      fogDensity = 0.01;
      this.renderer.toneMappingExposure = 1.05;
      this.hemiLight.color.setHex(0xffe4b5);
      this.hemiLight.groundColor.setHex(0x8b5a2b);
      this.dirLight.color.setHex(0xffcc99);
      this.dirLight.intensity = 2.0;
      this.dirLight.position.set(60, 40, 20); // sunset angle
    } else if (mapType === 'warehouse') {
      // Dark cool moody blue-grey
      fogColor = 0x1a2228;
      fogDensity = 0.02;
      this.renderer.toneMappingExposure = 0.85;
      this.hemiLight.color.setHex(0xa9c0d0);
      this.hemiLight.groundColor.setHex(0x1a1a1a);
      this.dirLight.color.setHex(0x8899aa);
      this.dirLight.intensity = 1.2;
      this.dirLight.position.set(10, 80, -20);
    } else if (mapType === 'snow') {
      // Dense white freeze
      fogColor = 0xe6f2ff;
      fogDensity = 0.035; // Volumetric snowstorm fog
      this.renderer.toneMappingExposure = 1.15;
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0xa6c3d9);
      this.dirLight.color.setHex(0xeef5ff);
      this.dirLight.intensity = 1.6;
      this.dirLight.position.set(-30, 90, -40);
    } else if (mapType === 'urban') {
      // Midnight dark city
      fogColor = 0x05070a;
      fogDensity = 0.025;
      this.renderer.toneMappingExposure = 0.75;
      this.hemiLight.color.setHex(0x506580);
      this.hemiLight.groundColor.setHex(0x050505);
      this.dirLight.color.setHex(0x0a1020);
      this.dirLight.intensity = 0.5; // faint moonlight
      this.dirLight.position.set(-20, 60, 30);
    } else if (mapType === 'training') {
      // Perfect clear high-contrast sky
      fogColor = 0xcae5ff;
      fogDensity = 0.004;
      this.renderer.toneMappingExposure = 1.1;
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0x6b8e23);
      this.dirLight.color.setHex(0xffffff);
      this.dirLight.intensity = 2.2;
      this.dirLight.position.set(40, 100, 30);
    }

    // Set Scene background color and volumetric fog
    this.scene.background = new THREE.Color(fogColor);
    this.scene.fog = new THREE.FogExp2(fogColor, fogDensity);
  }

  // Start a new match
  startMatch(map = 'desert', mode = 'tdm', difficulty = 'medium') {
    this.resumeAudio();

    this.match.map = map;
    this.match.mode = mode;
    this.match.difficulty = difficulty;
    this.match.timeLeft = mode === 'practice' ? 9999 : 180;
    this.match.scoreToWin = mode === 'survival' ? 999 : 25;
    this.match.playerScore = 0;
    this.match.botScore = 0;
    this.match.status = 'playing';
    this.match.killFeed = [];

    // Reset player scores
    this.player.health = 100;
    this.player.armor = 100;
    this.player.kills = 0;
    this.player.deaths = 0;
    this.player.assists = 0;
    this.player.headshots = 0;
    this.player.score = 0;
    this.player.shotsFired = 0;
    this.player.shotsHit = 0;
    this.player.accuracy = 0;

    // Load progress from localStorage
    this.loadProgress();

    // 1. Clear previous objects from scene
    this.clearMatchEntities();

    // 2. Configure atmospherics (fog, lighting)
    this.configureAtmospherics(map);

    // 3. Procedurally generate map geometry and waypoint nodes
    MapManager.generateMap(map, this.scene);
    
    // Add dynamic ambient sounds
    SoundManager.startAmbient(map);

    // 4. Spawn Player at valid spot
    const spawn = MapManager.getPlayerSpawn();
    this.player.pos.copy(spawn.pos);
    this.player.yaw = spawn.yaw;
    this.player.pitch = 0;
    this.player.vel.set(0, 0, 0);
    this.player.isGrounded = false;
    this.player.isCrouching = false;
    this.player.isSprinting = false;
    this.player.isSliding = false;

    // Reset weapon manager slot
    WeaponManager.resetLoadout();

    // 5. Spawn dynamic Bot enemies
    this.bots = [];
    let botCount = 5;
    if (mode === 'practice') botCount = 4;
    else if (mode === 'ffa') botCount = 7;
    else if (mode === '1vs2') botCount = 2;
    else if (mode === '1vs3') botCount = 3;
    else if (mode === '1vs4') botCount = 4;
    
    const difficultyLevel = ['easy', 'medium', 'hard', 'nightmare'].indexOf(difficulty);

    for (let i = 0; i < botCount; i++) {
      const botSpawn = MapManager.getBotSpawn(i);
      const botTeam = mode.startsWith('1vs') ? 'terrorist' : (mode === 'ffa' ? 'ffa' : (i % 2 === 0 ? 'terrorist' : 'counter-terrorist'));
      const bot = AIManager.createBot(
        i,
        botSpawn.pos,
        difficultyLevel,
        botTeam,
        this.scene
      );
      this.bots.push(bot);
    }

    // Set scoreboard lists initial
    this.updateScoreboard();

    // 6. Start Loop
    this.clock.getDelta(); // reset clock
    this.running = true;
    this.loop();

    this.pushStateToReact();
  }

  resumeAudio() {
    SoundManager.resumeContext();
  }

  clearMatchEntities() {
    // Remove old bots
    this.bots.forEach(b => AIManager.removeBot(b, this.scene));
    this.bots = [];

    // Remove old grenades
    this.grenades.forEach(g => {
      this.scene.remove(g.mesh);
    });
    this.grenades = [];

    // Remove old particles
    this.particles.forEach(p => {
      this.scene.remove(p.mesh);
    });
    this.particles = [];

    // Clear static collisions
    PhysicsManager.clear();
  }

  // Toggle Pausing
  togglePause() {
    if (this.match.status === 'playing') {
      this.match.status = 'paused';
      this.running = false;
      SoundManager.resumeContext();
    } else if (this.match.status === 'paused') {
      this.match.status = 'playing';
      this.running = true;
      this.clock.getDelta(); // reset delta
      this.loop();
    }
    this.pushStateToReact();
  }

  // End the match
  endMatch() {
    this.match.status = 'ended';
    this.running = false;
    
    // Unlock mouse
    if (document.exitPointerLock) {
      document.exitPointerLock();
    }

    SoundManager.stopAmbient();

    // XP calculation
    const xpGained = this.player.kills * 100 + this.player.headshots * 50 + (this.player.score * 5);
    this.player.xpEarned = xpGained;
    this.player.xp += xpGained;

    // Level ups
    const xpNeeded = this.player.level * 1000;
    if (this.player.xp >= xpNeeded) {
      this.player.level++;
      this.player.xp -= xpNeeded;
    }

    this.saveProgress();
    this.pushStateToReact();
  }

  // Save/Load to Local Storage
  saveProgress() {
    const data = {
      level: this.player.level,
      xp: this.player.xp,
      kills: this.player.kills, // accumulated totals can go here
      headshots: this.player.headshots
    };
    localStorage.setItem('strikeforce_progress', JSON.stringify(data));
  }

  loadProgress() {
    const raw = localStorage.getItem('strikeforce_progress');
    if (raw) {
      try {
        const data = JSON.parse(raw);
        this.player.level = data.level || 1;
        this.player.xp = data.xp || 0;
      } catch (e) {}
    }
  }

  // main render/tick loop
  loop() {
    if (!this.running || this.match.status !== 'playing') return;

    requestAnimationFrame(this.loop.bind(this));

    let dt = this.clock.getDelta();
    if (dt > 0.1) dt = 0.1; // lock physics rate to avoid clipping during freezes

    this.tick(dt);
    this.render(dt);
  }

  tick(dt) {
    // 1. Decrement match timer
    if (this.match.timeLeft > 0 && this.match.mode !== 'practice') {
      this.match.timeLeft -= dt;
      if (this.match.timeLeft <= 0) {
        this.match.timeLeft = 0;
        this.endMatch();
        return;
      }
    }

    // 2. Process Input & Player Movement
    this.updatePlayerMovement(dt);

    // 3. Update active Weapon Bobbing, ADS, Fire checks
    this.updatePlayerWeapon(dt);

    // 4. Update AI bots
    this.updateAIBots(dt);

    // 5. Update flying grenades & bullet tracers
    this.updateProjectiles(dt);

    // 6. Update visual particles
    this.updateParticles(dt);

    // 7. Dynamic Camera shakes decaying
    if (this.player.shakeIntensity > 0.01) {
      this.player.shakeIntensity *= Math.pow(0.05, dt); // fast decay
      this.player.cameraShake.set(
        (Math.random() - 0.5) * this.player.shakeIntensity,
        (Math.random() - 0.5) * this.player.shakeIntensity,
        (Math.random() - 0.5) * this.player.shakeIntensity
      );
    } else {
      this.player.cameraShake.set(0, 0, 0);
    }

    // Stream status update to React UI periodically
    this.pushStateToReact(dt);
  }

  render(dt = 0.016) {
    if (!this.renderer || !this.scene || !this.camera) return;

    // Apply player yaw/pitch camera rotations + camera shake
    this.camera.position.copy(this.player.pos);
    
    // Eyeline offset
    const crouchOffset = this.player.isCrouching ? 0.8 : 1.6;
    this.camera.position.y += crouchOffset;

    // Leaning offsets camera
    this.player.leanAmount = THREE.MathUtils.lerp(
      this.player.leanAmount, 
      this.player.lean * 0.45, 
      12.0 * dt // standard frame rate rate lerp
    );
    
    // Apply horizontal leaning slide relative to camera horizontal right
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.player.yaw);
    this.camera.position.add(right.multiplyScalar(this.player.leanAmount));

    // Shake offsets
    this.camera.position.add(this.player.cameraShake);

    // Orient camera rotation based on pitch and yaw
    const quaternion = new THREE.Quaternion();
    quaternion.setFromEuler(new THREE.Euler(this.player.pitch, this.player.yaw, this.player.leanAmount * -0.15, 'YXZ'));
    this.camera.quaternion.copy(quaternion);

    // Weapon rendering updates
    WeaponManager.update(this.camera, this.player.isFiring, this.player.isAiming, this.player.isSprinting, this.player.isGrounded, dt);

    this.renderer.render(this.scene, this.camera);
  }

  // Process player movement inputs and gravity
  updatePlayerMovement(dt) {
    // Desktop lean keys Q/E
    this.player.lean = 0;
    if (InputManager.isKeyDown('KeyQ')) this.player.lean = -1; // lean left
    if (InputManager.isKeyDown('KeyE')) this.player.lean = 1;  // lean right

    // Mobile/Desktop mouse look
    const look = InputManager.flushMouseDelta();
    this.player.yaw -= look.x;
    this.player.pitch = Math.max(-Math.PI / 2.05, Math.min(Math.PI / 2.05, this.player.pitch - look.y));

    // Movement vectors
    const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.player.yaw);
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.player.yaw);

    const moveDirection = new THREE.Vector3();
    if (InputManager.isKeyDown('KeyW')) moveDirection.add(forward);
    if (InputManager.isKeyDown('KeyS')) moveDirection.sub(forward);
    if (InputManager.isKeyDown('KeyA')) moveDirection.sub(right);
    if (InputManager.isKeyDown('KeyD')) moveDirection.add(right);
    
    moveDirection.normalize();

    // Crouch sliding and sprinting states
    const shiftDown = InputManager.isKeyDown('ShiftLeft');
    const ctrlDown = InputManager.isKeyDown('ControlLeft') || InputManager.isKeyDown('KeyC'); // C or Control
    
    // Crouching transitions
    if (ctrlDown && !this.player.isCrouching) {
      // Tap crouch during high speed sprint triggers crouch slide!
      if (this.player.isGrounded && this.player.isSprinting && moveDirection.length() > 0.1 && !this.player.isSliding) {
        this.player.isSliding = true;
        this.player.slideTime = 0.85; // 0.85 seconds slide duration
        this.player.slideDir.copy(forward).multiplyScalar(this.player.sprintSpeed * 1.3);
        SoundManager.playFootstep('concrete', 0.85); // scratchy slide sound
      }
      this.player.isCrouching = true;
    } else if (!ctrlDown && this.player.isCrouching) {
      // Check ceiling clearance before uncrouching!
      const testPos = this.player.pos.clone();
      testPos.y += 0.8;
      if (!PhysicsManager.checkOverlap(testPos, this.player.width, this.player.height, false)) {
        this.player.isCrouching = false;
        this.player.isSliding = false;
        this.player.slideTime = 0;
      }
    }

    // Sprinting
    this.player.isSprinting = shiftDown && moveDirection.length() > 0.1 && !this.player.isCrouching && !this.player.isAiming;

    // Sliding decays
    if (this.player.isSliding) {
      this.player.slideTime -= dt;
      if (this.player.slideTime <= 0) {
        this.player.isSliding = false;
      }
    }

    // Velocity calculations
    if (this.player.isSliding) {
      // Slide direction overrides other keys, slowly dampening
      this.player.slideDir.multiplyScalar(Math.pow(0.12, dt));
      this.player.vel.x = this.player.slideDir.x;
      this.player.vel.z = this.player.slideDir.z;
    } else {
      // Standard WASD velocity
      let targetSpeed = this.player.speed;
      if (this.player.isSprinting) targetSpeed = this.player.sprintSpeed;
      if (this.player.isCrouching) targetSpeed = this.player.crouchSpeed;

      const targetVelX = moveDirection.x * targetSpeed;
      const targetVelZ = moveDirection.z * targetSpeed;

      // Friction / Inertia lerp
      const accelRate = this.player.isGrounded ? 15.0 : 3.0; // lower air control
      this.player.vel.x = THREE.MathUtils.lerp(this.player.vel.x, targetVelX, accelRate * dt);
      this.player.vel.z = THREE.MathUtils.lerp(this.player.vel.z, targetVelZ, accelRate * dt);
    }

    // Gravity
    if (!this.player.isGrounded) {
      this.player.vel.y += PhysicsManager.gravity * dt;
    }

    // Jump trigger
    if (InputManager.isKeyDown('Space') && this.player.isGrounded && !this.player.isSliding) {
      this.player.vel.y = this.player.isCrouching ? this.player.jumpForce * 0.7 : this.player.jumpForce;
      this.player.isGrounded = false;
      SoundManager.playFootstep(MapManager.getSurfaceMaterial(this.player.pos), 0.5);
    }

    // Physics translation solver
    const prevGrounded = this.player.isGrounded;
    const result = PhysicsManager.moveActor(
      this.player.pos,
      this.player.vel,
      this.player.width,
      this.player.height,
      this.player.isCrouching,
      dt
    );

    this.player.pos.copy(result.pos);
    this.player.isGrounded = result.onGround;

    // Landed trigger
    if (this.player.isGrounded && !prevGrounded) {
      const surfaceMat = MapManager.getSurfaceMaterial(this.player.pos);
      SoundManager.playFootstep(surfaceMat, 0.7);
      
      // Land shake
      this.triggerShake(0.12);
      
      // Bunny hopping speed multiplier check!
      if (InputManager.isKeyDown('Space')) {
        // Bunny hop timing success!
        this.player.vel.y = this.player.jumpForce;
        this.player.isGrounded = false;
      }
    }

    // Footsteps accumulation cycle
    if (this.player.isGrounded && moveDirection.length() > 0.1) {
      const stepFreq = this.player.isSprinting ? 0.32 : (this.player.isCrouching ? 0.55 : 0.44);
      this.player.stepDistance += dt;
      if (this.player.stepDistance >= stepFreq) {
        this.player.stepDistance = 0;
        const surfaceMat = MapManager.getSurfaceMaterial(this.player.pos);
        SoundManager.playFootstep(surfaceMat, this.player.isCrouching ? 0.15 : (this.player.isSprinting ? 0.55 : 0.35));
      }
    } else {
      this.player.stepDistance = 0;
    }

    // Border fall zones check
    if (this.player.pos.y < -35) {
      this.damagePlayer(100, 'Fall Out'); // fell out of world
    }
  }

  // Update weapon fire
  updatePlayerWeapon(dt) {
    this.player.isFiring = InputManager.isFiring;
    this.player.isAiming = InputManager.isAiming;

    // Shoot weapon
    if (this.player.isFiring && WeaponManager.canFire()) {
      const currentGun = WeaponManager.getCurrentWeapon();
      this.player.shotsFired++;

      // Trigger positional procedural sound
      SoundManager.playShot(currentGun.type, true);

      // Procedural Recoil Screen shake
      this.triggerShake(currentGun.recoilKick * 0.75);

      // Yaw / Pitch recoil spray jump
      const sprayYaw = (Math.random() - 0.5) * currentGun.spraySize * 0.8;
      const sprayPitch = (Math.random() * 0.4 + 0.6) * currentGun.recoilKick * 0.6;
      this.player.yaw += sprayYaw;
      this.player.pitch += sprayPitch;

      // Draw dynamic glowing Muzzle flash and shell casing
      this.spawnMuzzleFlash(currentGun);
      this.spawnShellCasing(currentGun);

      // Perform direct raycast hit detection
      const fireDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      
      // Add dynamic inaccuracy based on sprinting / crouched
      let spread = currentGun.spread;
      if (this.player.isSprinting) spread *= 2.8;
      if (this.player.isCrouching) spread *= 0.6;
      if (!this.player.isGrounded) spread *= 3.5;

      const spreadDir = fireDir.clone().add(new THREE.Vector3(
        (Math.random() - 0.5) * spread,
        (Math.random() - 0.5) * spread,
        (Math.random() - 0.5) * spread
      )).normalize();

      // Collect target bounding boxes (active bots)
      const raycastTargets = this.bots.map(bot => ({
        id: bot.id,
        min: new THREE.Vector3(bot.pos.x - bot.width, bot.pos.y, bot.pos.z - bot.width),
        max: new THREE.Vector3(bot.pos.x + bot.width, bot.pos.y + bot.height, bot.pos.z + bot.width),
        isBot: true,
        isHead: false
      }));

      // Shoot raycast!
      const hit = PhysicsManager.castRay(this.camera.position, spreadDir, currentGun.range, raycastTargets, currentGun.penetration);

      if (hit) {
        // Draw bullet tracer line
        this.spawnTracer(WeaponManager.getMuzzlePosition(), hit.point);

        if (hit.type === 'bot') {
          this.player.shotsHit++;
          // Apply damage
          let finalDmg = currentGun.damage;
          if (hit.isHeadshot) {
            finalDmg *= 3.5; // Headshot multiplier
            SoundManager.playHeadshotDing();
            this.spawnBloodSplatter(hit.point, hit.normal, true);
          } else if (hit.isLimb) {
            finalDmg *= 0.65; // lower limb dmg
            SoundManager.playHitmarker();
            this.spawnBloodSplatter(hit.point, hit.normal, false);
          } else {
            SoundManager.playHitmarker();
            this.spawnBloodSplatter(hit.point, hit.normal, false);
          }

          if (hit.penetrated) {
            finalDmg *= 0.5; // halved on wall bang
          }

          // Damage bot
          this.damageBot(hit.targetId, finalDmg, hit.isHeadshot);
        } else if (hit.type === 'environment') {
          // Play impact sound
          // Spawn wall debris sparks
          this.spawnDebrisSparks(hit.point, hit.normal, hit.material);
        }
      } else {
        // Draw simple bullet path
        const farPoint = this.camera.position.clone().add(spreadDir.clone().multiplyScalar(currentGun.range));
        this.spawnTracer(WeaponManager.getMuzzlePosition(), farPoint);
      }

      // Decrement ammo
      WeaponManager.consumeAmmo();
    }
  }

  // Update AI bot states
  updateAIBots(dt) {
    this.bots.forEach(bot => {
      if (bot.health <= 0) return;

      // Bot logic updates (AIManager)
      AIManager.updateBot(bot, this.player, this.bots, dt, this.scene);

      // Handle Bot Shooting
      if (bot.isShooting && bot.canShootTimer <= 0) {
        bot.canShootTimer = bot.fireRate;
        
        // Bot shot sound
        SoundManager.playShot(bot.weapon.type, false, bot.pos, this.player.pos, new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion));

        // Draw muzzle flash on bot weapon
        this.spawnBotMuzzleFlash(bot);

        // Raycast bot shot towards Player
        const raycastTargets = [{
          id: 'player',
          min: new THREE.Vector3(this.player.pos.x - this.player.width, this.player.pos.y, this.player.pos.z - this.player.width),
          max: new THREE.Vector3(this.player.pos.x + this.player.width, this.player.pos.y + this.player.height, this.player.pos.z + this.player.width),
          isBot: false
        }];

        const botDir = bot.aimDir.clone();
        // Bot spread based on difficulty
        const spreadFactor = bot.difficulty === 0 ? 0.08 : (bot.difficulty === 1 ? 0.04 : (bot.difficulty === 2 ? 0.02 : 0.005));
        botDir.add(new THREE.Vector3(
          (Math.random() - 0.5) * spreadFactor,
          (Math.random() - 0.5) * spreadFactor,
          (Math.random() - 0.5) * spreadFactor
        )).normalize();

        const hit = PhysicsManager.castRay(bot.eyePos, botDir, 80, raycastTargets, 0);
        const botMuzzle = bot.eyePos.clone().add(bot.aimDir.clone().multiplyScalar(1.2)); // approximation

        if (hit) {
          this.spawnTracer(botMuzzle, hit.point);

          if (hit.type === 'player') {
            // Apply damage to player
            let finalDmg = bot.weapon.damage * 0.85; // slightly scaled down for playability
            if (hit.isHeadshot) {
              finalDmg *= 2.5;
            }
            this.damagePlayer(finalDmg, bot.name, hit.isHeadshot);
          } else {
            this.spawnDebrisSparks(hit.point, hit.normal, hit.material);
          }
        } else {
          const farPoint = botMuzzle.clone().add(botDir.multiplyScalar(80));
          this.spawnTracer(botMuzzle, farPoint);
        }
      }
    });
  }

  // Update flying Grenades
  updateProjectiles(dt) {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const gren = this.grenades[i];
      gren.timer -= dt;

      const physicsResult = PhysicsManager.updateGrenadePhysics(gren, dt);
      
      // Update mesh position
      gren.mesh.position.copy(gren.pos);

      // Play bouncing click sound on collision
      if (physicsResult.hasCollided && gren.vel.length() > 1.2) {
        SoundManager.playReloadClick('bolt_pull'); // approximation click
      }

      // Explosion trigger
      if (gren.timer <= 0) {
        this.explodeGrenade(gren);
        this.scene.remove(gren.mesh);
        this.grenades.splice(i, 1);
      }
    }
  }

  // Throw Grenade
  throwGrenade() {
    this.resumeAudio();
    
    // Check if player has grenade
    if (this.match.mode === 'practice') {
      // infinite
    } else {
      // check loadout
    }

    const type = WeaponManager.getCurrentGrenadeType();
    if (!type) return;

    // Create Grenade mesh (colored small sphere)
    const geom = new THREE.SphereGeometry(0.16, 8, 8);
    let color = 0x556b2f; // green
    if (type === 'flash') color = 0xdcdcdc; // white/silver
    if (type === 'smoke') color = 0x4f5b66; // grey
    if (type === 'molotov') color = 0xff5500; // orange bottle

    const mat = new THREE.MeshStandardMaterial({ 
      color, 
      roughness: 0.8,
      metalness: 0.3
    });
    
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    this.scene.add(mesh);

    // Initial position slightly forward
    const spawnPos = this.camera.position.clone();
    const throwDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    spawnPos.add(throwDir.clone().multiplyScalar(0.5));
    
    mesh.position.copy(spawnPos);

    // Velocity vector (combining player current velocity + high punch forward)
    const initialVel = throwDir.clone().multiplyScalar(16.0);
    initialVel.y += 4.5; // lob up angle
    
    // add horizontal player momentum
    initialVel.x += this.player.vel.x * 0.4;
    initialVel.z += this.player.vel.z * 0.4;

    this.grenades.push({
      type,
      pos: spawnPos,
      vel: initialVel,
      radius: 0.16,
      restitution: type === 'molotov' ? 0.15 : 0.45, // bottles bounce less
      timer: type === 'molotov' ? 1.5 : 2.5, // fuse timer
      mesh
    });
    
    // Play swoosh sound
    SoundManager.playFootstep('sand', 0.2);
  }

  // Explode throwable
  explodeGrenade(gren) {
    // 1. Synthesize Explosion Sound
    SoundManager.playExplosion(gren.pos, this.player.pos, new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion));

    // 2. Perform spherical splash damage on bots/player
    const maxRadius = 15.0;
    
    if (gren.type === 'frag' || gren.type === 'molotov') {
      const isFrag = gren.type === 'frag';
      const maxDamage = isFrag ? 140 : 45; // Frag is lethal, molotov is initial splash + ticking fire

      // Splash Player
      const distToPlayer = gren.pos.distanceTo(this.player.pos);
      if (distToPlayer <= maxRadius) {
        const falloff = 1.0 - (distToPlayer / maxRadius);
        const finalDmg = maxDamage * falloff;
        this.damagePlayer(finalDmg, isFrag ? 'HE Grenade' : 'Molotov Fire');
      }

      // Splash Bots
      this.bots.forEach(bot => {
        if (bot.health <= 0) return;
        const dist = gren.pos.distanceTo(bot.pos);
        if (dist <= maxRadius) {
          const falloff = 1.0 - (dist / maxRadius);
          const finalDmg = maxDamage * falloff;
          this.damageBot(bot.id, finalDmg, false);
        }
      });

      // Spawn Fire/Exp particles
      this.spawnExplosionParticles(gren.pos, isFrag ? 'exp' : 'fire');
    } 
    else if (gren.type === 'flash') {
      // Splash blindness
      const flashRange = 25.0;
      
      // Check player line-of-sight & looking angle
      const distToPlayer = gren.pos.distanceTo(this.player.pos);
      if (distToPlayer <= flashRange) {
        // Blind player
        SoundManager.playFlashbangTinnitus(5.0);
        this.triggerFlashEffect(distToPlayer);
      }

      // Flash bots
      this.bots.forEach(bot => {
        if (bot.health <= 0) return;
        const dist = gren.pos.distanceTo(bot.pos);
        if (dist <= flashRange) {
          // flash bot state FSM
          bot.state = 'flashbanged';
          bot.flashTimer = 4.5 * (1.0 - dist / flashRange);
        }
      });

      this.spawnExplosionParticles(gren.pos, 'flash');
    }
    else if (gren.type === 'smoke') {
      // Spawn persistent expanding smoke cloud particles!
      this.spawnSmokeGrenadeCloud(gren.pos);
    }
  }

  // ----------------------------------------------------
  // Dynamic Particle spawning loops
  // ----------------------------------------------------
  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }

      // Kinematics translation
      if (p.physics) {
        p.vel.y += PhysicsManager.gravity * dt * 0.4; // slight gravity
        p.pos.add(p.vel.clone().multiplyScalar(dt));
        p.mesh.position.copy(p.pos);

        // bounce on floor
        if (p.pos.y < 0.1 && p.vel.y < 0) {
          p.vel.y = -p.vel.y * 0.3; // bounce decay
          p.vel.x *= 0.5;
          p.vel.z *= 0.5;
        }
      }

      // Fade / scaling scales
      if (p.type === 'smoke' || p.type === 'flash') {
        const scale = p.startSize + (p.endSize - p.startSize) * (1.0 - p.life / p.maxLife);
        p.mesh.scale.set(scale, scale, scale);
        
        // opacity
        if (p.mesh.material.opacity !== undefined) {
          p.mesh.material.opacity = (p.life / p.maxLife) * 0.8;
        }
      } else if (p.type === 'tracer') {
        // fade tracer width
        p.mesh.scale.x *= 0.85;
        p.mesh.scale.z *= 0.85;
      }
    }
  }

  spawnTracer(start, end) {
    const distance = start.distanceTo(end);
    const geometry = new THREE.CylinderGeometry(0.04, 0.04, distance, 4);
    
    // Rotate cylinder to point from start to end
    geometry.rotateX(Math.PI / 2); // align with depth axis
    
    const material = new THREE.MeshBasicMaterial({
      color: 0xffe680, // glowing yellow bullet trail
      transparent: true,
      opacity: 0.85
    });

    const mesh = new THREE.Mesh(geometry, material);
    
    // Position at midpoint
    const midpoint = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    mesh.position.copy(midpoint);
    mesh.lookAt(end);

    this.scene.add(mesh);
    this.particles.push({
      type: 'tracer',
      mesh,
      life: 0.12,
      maxLife: 0.12,
      physics: false
    });
  }

  spawnMuzzleFlash(gun) {
    const flashGeom = new THREE.ConeGeometry(0.25, 0.65, 8);
    flashGeom.rotateX(-Math.PI / 2); // point forward
    
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xff9900,
      transparent: true,
      opacity: 0.95
    });
    const flash = new THREE.Mesh(flashGeom, flashMat);
    
    const muz = WeaponManager.getMuzzlePosition();
    flash.position.copy(muz);
    
    // Align with camera direction
    flash.quaternion.copy(this.camera.quaternion);

    this.scene.add(flash);
    this.particles.push({
      type: 'flash',
      mesh: flash,
      life: 0.05,
      maxLife: 0.05,
      startSize: 1.0,
      endSize: 1.6,
      physics: false
    });
  }

  spawnBotMuzzleFlash(bot) {
    const flashGeom = new THREE.ConeGeometry(0.2, 0.5, 6);
    flashGeom.rotateX(-Math.PI / 2);
    
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffaa00,
      transparent: true,
      opacity: 0.9
    });
    const flash = new THREE.Mesh(flashGeom, flashMat);
    
    const muz = bot.eyePos.clone().add(bot.aimDir.clone().multiplyScalar(1.2));
    flash.position.copy(muz);
    flash.lookAt(bot.eyePos.clone().add(bot.aimDir.clone().multiplyScalar(5.0)));

    this.scene.add(flash);
    this.particles.push({
      type: 'flash',
      mesh: flash,
      life: 0.05,
      maxLife: 0.05,
      startSize: 0.8,
      endSize: 1.3,
      physics: false
    });
  }

  spawnShellCasing(gun) {
    const geom = new THREE.CylinderGeometry(0.015, 0.015, 0.06, 4);
    const mat = new THREE.MeshStandardMaterial({ 
      color: 0xd4af37, // brass gold
      roughness: 0.3,
      metalness: 0.8
    });
    const mesh = new THREE.Mesh(geom, mat);
    this.scene.add(mesh);

    const pos = WeaponManager.getMuzzlePosition();
    // offset back slightly to emulate eject slot
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    
    pos.sub(fwd.multiplyScalar(0.4)).add(right.multiplyScalar(0.18));
    mesh.position.copy(pos);

    // fly out to right-up-back
    const ejectVel = right.clone().multiplyScalar(3.5).add(new THREE.Vector3(0, 2.0, 0)).sub(fwd.clone().multiplyScalar(1.5));
    
    // add minor random deviation
    ejectVel.add(new THREE.Vector3(
      (Math.random() - 0.5) * 0.8,
      (Math.random() - 0.5) * 0.8,
      (Math.random() - 0.5) * 0.8
    ));

    this.particles.push({
      type: 'casing',
      mesh,
      pos,
      vel: ejectVel,
      life: 1.5,
      maxLife: 1.5,
      physics: true
    });
  }

  spawnDebrisSparks(point, normal, materialType) {
    // Determine spark colors depending on material type
    let color = 0xaaaaaa; // concrete concrete grey
    if (materialType === 'wood') color = 0x8b5a2b;
    if (materialType === 'metal') color = 0xffcc00; // bright spark yellow
    if (materialType === 'snow') color = 0xffffff;

    const sparkCount = materialType === 'metal' ? 8 : 4;
    const geom = new THREE.BoxGeometry(0.035, 0.035, 0.035);

    for (let i = 0; i < sparkCount; i++) {
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(geom, mat);
      this.scene.add(mesh);

      mesh.position.copy(point);

      // velocity spraying outwards along normal with minor random offsets
      const vel = normal.clone().multiplyScalar(4.5).add(new THREE.Vector3(
        (Math.random() - 0.5) * 5.0,
        (Math.random() - 0.5) * 5.0,
        (Math.random() - 0.5) * 5.0
      ));

      this.particles.push({
        type: 'spark',
        mesh,
        pos: point.clone(),
        vel,
        life: 0.4 + Math.random() * 0.3,
        maxLife: 0.7,
        physics: true
      });
    }
  }

  spawnBloodSplatter(point, normal, isHeadshot) {
    const pCount = isHeadshot ? 15 : 6;
    const size = isHeadshot ? 0.075 : 0.055;
    const geom = new THREE.BoxGeometry(size, size, size);

    for (let i = 0; i < pCount; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x800000 }); // deep crimson red blood
      const mesh = new THREE.Mesh(geom, mat);
      this.scene.add(mesh);

      mesh.position.copy(point);

      const vel = normal.clone().multiplyScalar(3.0).add(new THREE.Vector3(
        (Math.random() - 0.5) * 4.0,
        (Math.random() - 0.5) * 4.0,
        (Math.random() - 0.5) * 4.0
      ));

      this.particles.push({
        type: 'blood',
        mesh,
        pos: point.clone(),
        vel,
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        physics: true
      });
    }
  }

  spawnExplosionParticles(center, type = 'exp') {
    const size = type === 'flash' ? 1.5 : 1.0;
    const count = type === 'fire' ? 40 : 25;

    for (let i = 0; i < count; i++) {
      const geom = new THREE.SphereGeometry(size * (0.3 + Math.random() * 0.7), 8, 8);
      
      let color = 0xff5500; // fiery orange
      if (type === 'flash') color = 0xffffff;
      else if (Math.random() > 0.6) color = 0xffaa00; // yellow spark
      else if (Math.random() > 0.8) color = 0x222222; // black soot

      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.85
      });
      const mesh = new THREE.Mesh(geom, mat);
      this.scene.add(mesh);

      mesh.position.copy(center);

      // radial explosion vector
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      const speed = type === 'flash' ? (8.0 + Math.random() * 15.0) : (5.0 + Math.random() * 12.0);

      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.sin(phi) * Math.sin(theta),
        Math.cos(phi)
      ).multiplyScalar(speed);

      this.particles.push({
        type: 'smoke',
        mesh,
        pos: center.clone(),
        vel,
        life: type === 'fire' ? (0.6 + Math.random() * 0.9) : (0.4 + Math.random() * 0.5),
        maxLife: 1.0,
        startSize: 1.0,
        endSize: type === 'fire' ? 0.1 : 3.0,
        physics: true
      });
    }
  }

  spawnSmokeGrenadeCloud(center) {
    const count = 35; // cloud size

    for (let i = 0; i < count; i++) {
      const geom = new THREE.SphereGeometry(2.0 + Math.random() * 1.5, 8, 8);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x999999, // thick white grey smoke
        transparent: true,
        opacity: 0.6
      });
      const mesh = new THREE.Mesh(geom, mat);
      this.scene.add(mesh);

      // Spread spawn in dynamic circles
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * 1.8;
      
      const spawnPos = center.clone().add(new THREE.Vector3(
        Math.cos(angle) * r,
        (Math.random() - 0.5) * 1.2,
        Math.sin(angle) * r
      ));
      mesh.position.copy(spawnPos);

      // low speed expanding vectors
      const vel = new THREE.Vector3(
        Math.cos(angle) * (0.2 + Math.random() * 0.8),
        Math.random() * 0.3,
        Math.sin(angle) * (0.2 + Math.random() * 0.8)
      );

      this.particles.push({
        type: 'smoke',
        mesh,
        pos: spawnPos,
        vel,
        life: 8.0 + Math.random() * 6.0, // long persistent lifespan (8-14s)
        maxLife: 14.0,
        startSize: 0.5,
        endSize: 2.2,
        physics: false
      });
    }
  }

  // ----------------------------------------------------
  // Damage & Mechanics Core
  // ----------------------------------------------------
  triggerShake(intensity) {
    this.player.shakeIntensity = Math.min(0.6, this.player.shakeIntensity + intensity);
  }

  triggerFlashEffect(distance) {
    // Bridge to state listener
    if (this.onStateUpdate) {
      const flashOpacity = Math.max(0, 1.0 - (distance / 25.0));
      this.activeFlashOpacity = flashOpacity;
      // trigger state push
    }
  }

  damagePlayer(amount, sourceName, isHeadshot = false) {
    if (this.player.health <= 0 || this.match.status !== 'playing') return;

    // Apply Armor mitigation: 65% goes to health, 35% goes to armor if armored
    let mitigatedAmt = amount;
    if (this.player.armor > 0) {
      const armorDmg = amount * 0.35;
      this.player.armor = Math.max(0, this.player.armor - armorDmg);
      mitigatedAmt = amount * 0.65;
    }

    this.player.health = Math.max(0, this.player.health - mitigatedAmt);

    // Screen punch red shake
    this.triggerShake(amount * 0.04);
    SoundManager.playFootstep('wood', 0.85); // meaty hit impact thump

    // Direct damage red flashes indicator to state overlay
    this.damageReceivedFlash = true;

    if (this.player.health <= 0) {
      this.player.health = 0;
      this.handlePlayerDeath(sourceName);
    }
    
    this.pushStateToReact();
  }

  handlePlayerDeath(sourceName) {
    this.player.deaths++;
    this.player.isFiring = false;
    this.player.isAiming = false;
    InputManager.isFiring = false;
    InputManager.isAiming = false;

    // Trigger Positional dynamic death hum or deep ring
    SoundManager.playExplosion(this.player.pos, this.player.pos, new THREE.Vector3(0,0,-1));

    // Register to feed
    this.registerKillFeed(sourceName, 'You', false);

    // Respawn timer sequence
    setTimeout(() => {
      if (this.match.status !== 'playing') return;

      this.player.health = 100;
      this.player.armor = 100;
      
      const spawn = MapManager.getPlayerSpawn();
      this.player.pos.copy(spawn.pos);
      this.player.yaw = spawn.yaw;
      this.player.pitch = 0;
      this.player.vel.set(0, 0, 0);
      this.player.isGrounded = false;
      this.player.isSliding = false;

      WeaponManager.resetLoadout();

      this.pushStateToReact();
    }, 4000); // 4 seconds respawn delay
  }

  damageBot(botId, amount, isHeadshot = false) {
    const bot = this.bots.find(b => b.id === botId);
    if (!bot || bot.health <= 0) return;

    bot.health = Math.max(0, bot.health - amount);
    bot.aggroTarget = this.player; // bot snaps to shoot back!
    bot.state = 'chasing';

    if (bot.health <= 0) {
      bot.health = 0;
      this.handleBotDeath(bot, isHeadshot);
    }
  }

  handleBotDeath(bot, isHeadshot) {
    this.player.kills++;
    this.player.score += isHeadshot ? 150 : 100;
    if (isHeadshot) this.player.headshots++;

    // Register Feed
    this.registerKillFeed('You', bot.name, isHeadshot);

    // Remove bot mesh from scene or active FSM, convert to dead model
    AIManager.removeBot(bot, this.scene);

    // Play death thud
    SoundManager.playFootstep('concrete', 0.7);

    // Update scoreboard
    this.updateScoreboard();

    // Check match victory constraints
    if (this.match.mode === 'ffa' || this.match.mode === 'tdm') {
      this.match.playerScore++;
      
      if (this.match.playerScore >= this.match.scoreToWin) {
        this.endMatch();
        return;
      }
    }

    // Respawn bot shortly after
    setTimeout(() => {
      if (this.match.status !== 'playing') return;

      const idx = this.bots.indexOf(bot);
      if (idx !== -1) {
        const botSpawn = MapManager.getBotSpawn(idx);
        AIManager.respawnBot(bot, botSpawn.pos, this.scene);
      }
    }, 5000); // 5s respawn
  }

  registerKillFeed(attacker, victim, headshot) {
    const feed = {
      attacker,
      victim,
      headshot,
      time: Date.now()
    };
    
    this.match.killFeed.unshift(feed); // insert at front
    if (this.match.killFeed.length > 5) {
      this.match.killFeed.pop(); // limit to 5
    }
  }

  // Update Scoreboard list
  updateScoreboard() {
    const list = [
      { name: 'You', kills: this.player.kills, deaths: this.player.deaths, score: this.player.score }
    ];

    this.bots.forEach(bot => {
      list.push({
        name: bot.name,
        kills: bot.kills || 0,
        deaths: bot.deaths || 0,
        score: (bot.kills || 0) * 100
      });
    });

    // sort by score desc
    list.sort((a, b) => b.score - a.score);
    this.match.scoreboard = list;
  }

  pushStateToReact(dt = 0.016) {
    if (!this.onStateUpdate) return;

    // Get current ammunition
    const currentGun = WeaponManager.getCurrentWeapon();
    const loadout = WeaponManager.getLoadout();

    const activeFlash = this.activeFlashOpacity || 0;
    if (this.activeFlashOpacity > 0.01) {
      this.activeFlashOpacity *= Math.pow(0.1, dt); // fast fade
    } else {
      this.activeFlashOpacity = 0;
    }

    const hitFlash = this.damageReceivedFlash || false;
    this.damageReceivedFlash = false; // reset flag

    this.onStateUpdate({
      health: Math.round(this.player.health),
      armor: Math.round(this.player.armor),
      kills: this.player.kills,
      deaths: this.player.deaths,
      score: this.player.score,
      xp: this.player.xp,
      level: this.player.level,
      weaponName: currentGun ? currentGun.name : 'Knife',
      weaponAmmo: currentGun ? currentGun.ammo : 0,
      weaponMaxAmmo: currentGun ? currentGun.maxAmmo : 0,
      weaponReservoirs: currentGun ? currentGun.reservoir : 0,
      grenadeType: WeaponManager.getCurrentGrenadeType() || 'frag',
      timeLeft: Math.round(this.match.timeLeft),
      playerScore: this.match.playerScore,
      botScore: this.match.botScore,
      matchStatus: this.match.status,
      killFeed: [...this.match.killFeed],
      scoreboard: [...this.match.scoreboard],
      flashOpacity: activeFlash,
      damageReceivedFlash: hitFlash,
      minimapGrid: MapManager.getMinimapOverlayData() // coordinates of blocks
    });
  }
}

export default new GameEngine();
