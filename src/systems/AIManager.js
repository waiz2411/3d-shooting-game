import * as THREE from 'three';
import PhysicsManager from '../engine/PhysicsManager';
import MapManager from './MapManager';
import SoundManager from '../engine/SoundManager';
import TextureGenerator from './TextureGenerator';

class AIManager {
  constructor() {
    this.botNames = [
      'Ghost', 'Soap', 'Price', 'Gaz', 'Roach', 'Grinch', 'Kruger', 'Nikto', 'Alex', 'Adler', 'Mason', 'Woods'
    ];
  }

  // 1. Create a dynamic Bot Soldier mesh and FSM brain
  createBot(id, pos, difficultyIdx, team, scene) {
    const name = this.botNames[id % this.botNames.length];
    const difficulty = ['easy', 'medium', 'hard', 'nightmare'][difficultyIdx];

    // Create 3D blocky bot mesh group
    const group = new THREE.Group();
    group.position.copy(pos);
    scene.add(group);

    // Assembly geometries
    const camoType = team === 'terrorist' ? 'desert' : 'urban';
    const camoTexture = TextureGenerator.getCamoPattern(camoType);

    const matBody = new THREE.MeshStandardMaterial({
      map: camoTexture,
      roughness: 0.8,
      metalness: 0.1
    });

    const matHead = new THREE.MeshStandardMaterial({
      color: 0xdeb887, // flesh peach
      roughness: 0.7
    });

    const matHelmet = new THREE.MeshStandardMaterial({
      color: 0x1f262a, // dark navy helmets
      roughness: 0.5
    });

    // Body Chest
    const chestGeom = new THREE.BoxGeometry(0.7, 0.9, 0.45);
    const chest = new THREE.Mesh(chestGeom, matBody);
    chest.position.set(0, 0.75, 0);
    chest.castShadow = true;
    chest.receiveShadow = true;
    group.add(chest);

    // Head
    const headGeom = new THREE.BoxGeometry(0.35, 0.35, 0.35);
    const head = new THREE.Mesh(headGeom, matHead);
    head.position.set(0, 1.3, 0);
    head.castShadow = true;
    group.add(head);

    // Helmet
    const helmetGeom = new THREE.BoxGeometry(0.38, 0.15, 0.38);
    const helmet = new THREE.Mesh(helmetGeom, helmetHelmetMat());
    helmet.position.set(0, 1.45, 0.02);
    group.add(helmet);

    // Bot Weapons holder (representing barrel pointing forward)
    const weaponGeom = new THREE.BoxGeometry(0.1, 0.1, 0.65);
    const matWeapon = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const gun = new THREE.Mesh(weaponGeom, matWeapon);
    gun.position.set(0.2, 0.85, -0.35);
    group.add(gun);
    
    // Fallback helper function to make eslint happy
    function helmetHelmetMat() {
      return matHelmet;
    }

    // AI FSM properties
    const bot = {
      id,
      name,
      team,
      difficulty,
      difficultyValue: difficultyIdx,
      health: 100,
      maxHealth: 100,
      kills: 0,
      deaths: 0,
      pos: pos.clone(),
      vel: new THREE.Vector3(0, 0, 0),
      width: 0.5,
      height: 1.6,
      yaw: Math.random() * Math.PI * 2,
      pitch: 0,
      
      // AI Logic Variables
      state: 'patrol', // patrol, chasing, shooting, takecover, flashbanged, investigate
      currentWaypointIdx: 0,
      targetWaypointIdx: 0,
      investigatePos: null,
      aggroTarget: null, // pointer to player
      
      // Weapon parameters
      weapon: this.getBotWeapon(difficultyIdx),
      fireRate: 0.18 + Math.random() * 0.1,
      canShootTimer: 0,
      shootDelayTimer: 0.4 + Math.random() * 0.5, // initial reaction delay
      strafingTimer: 0,
      strafingDir: 1,

      // Flashbang blinding timers
      flashTimer: 0,

      // Meshes references
      mesh: group,
      gunMesh: gun,
      eyePos: new THREE.Vector3(pos.x, pos.y + 1.3, pos.z),
      aimDir: new THREE.Vector3(0, 0, -1)
    };

    // Pick a starting waypoint
    bot.currentWaypointIdx = Math.floor(Math.random() * MapManager.waypoints.length);
    bot.targetWaypointIdx = this.getNewWaypoint(bot.currentWaypointIdx);

    return bot;
  }

  getBotWeapon(difficulty) {
    const weapons = [
      { type: 'pistol', damage: 18, fireRate: 0.45 },
      { type: 'smg', damage: 22, fireRate: 0.12 },
      { type: 'rifle', damage: 32, fireRate: 0.15 },
      { type: 'rifle', damage: 38, fireRate: 0.14 } // high diff
    ];
    return weapons[Math.min(difficulty, weapons.length - 1)];
  }

  // 2. FSM Tick Updates
  updateBot(bot, player, allBots, dt, scene) {
    if (bot.health <= 0) return;

    // Decay fire and shoot timers
    if (bot.canShootTimer > 0) bot.canShootTimer -= dt;
    if (bot.shootDelayTimer > 0) bot.shootDelayTimer -= dt;
    if (bot.flashTimer > 0) bot.flashTimer -= dt;

    // Update internal positions
    bot.pos.copy(bot.mesh.position);
    bot.eyePos.set(bot.pos.x, bot.pos.y + 1.3, bot.pos.z);

    // 1. Sensory Line of Sight Check
    const hasLOS = this.checkLineOfSight(bot, player);
    
    // Check if player shoots or is heard
    const playerSpeed = player.vel.length();
    const isPlayerNoisy = playerSpeed > 7.0 || player.isFiring; // sprinting or shooting
    const heardPlayer = isPlayerNoisy && bot.pos.distanceTo(player.pos) < (player.isFiring ? 65.0 : 25.0);

    // 2. State Machine transitions
    if (bot.flashTimer > 0) {
      bot.state = 'flashbanged';
    } 
    else if (hasLOS && player.health > 0) {
      if (bot.state !== 'shooting' && bot.state !== 'takecover') {
        bot.state = 'chasing';
        // reaction lag
        bot.shootDelayTimer = bot.difficulty === 'easy' ? 0.95 : (bot.difficulty === 'medium' ? 0.5 : (bot.difficulty === 'hard' ? 0.22 : 0.08));
      }
      
      // Low health triggers retreat cover FSM
      if (bot.health < 35 && bot.state !== 'takecover' && bot.difficultyValue >= 1) {
        bot.state = 'takecover';
        bot.targetWaypointIdx = this.getCoverWaypoint(bot.pos, player.pos);
      }
    } 
    else if (heardPlayer && player.health > 0 && bot.state !== 'takecover') {
      bot.state = 'investigate';
      bot.investigatePos = player.pos.clone();
    } 
    else {
      // Return to patrol if lost target
      if (bot.state === 'shooting' || bot.state === 'chasing') {
        bot.state = 'patrol';
        bot.investigatePos = null;
      }
    }

    // 3. State Behavior Actions execution
    if (bot.state === 'flashbanged') {
      this.executeBlindWalk(bot, dt);
    } 
    else if (bot.state === 'shooting') {
      this.executeShooting(bot, player, dt);
    } 
    else if (bot.state === 'chasing') {
      this.executeChase(bot, player, dt);
    } 
    else if (bot.state === 'takecover') {
      this.executeCoverRetreat(bot, player, dt);
    } 
    else if (bot.state === 'investigate') {
      this.executeInvestigate(bot, dt);
    } 
    else {
      this.executePatrol(bot, dt);
    }

    // Limit bot bounds falling
    if (bot.mesh.position.y < -30) {
      bot.health = 0;
    }
  }

  // ----------------------------------------------------
  // FSM Action scripts
  // ----------------------------------------------------
  
  // A. Patrol corridors
  executePatrol(bot, dt) {
    if (MapManager.waypoints.length === 0) return;

    const targetWaypoint = MapManager.waypoints[bot.targetWaypointIdx];
    if (!targetWaypoint) return;

    const targetPos = targetWaypoint.pos.clone();
    // Keep vertical same
    targetPos.y = bot.pos.y;

    const dist = bot.pos.distanceTo(targetPos);
    if (dist < 1.0) {
      // Arrived! corner peeking turn around
      bot.currentWaypointIdx = bot.targetWaypointIdx;
      
      // Select new waypoint
      bot.targetWaypointIdx = this.getNewWaypoint(bot.currentWaypointIdx);
    }

    // steer towards target
    const steerDir = new THREE.Vector3().subVectors(targetPos, bot.pos).normalize();
    
    // slow walk speed
    const walkSpeed = bot.difficulty === 'easy' ? 2.5 : 4.0;
    bot.vel.x = steerDir.x * walkSpeed;
    bot.vel.z = steerDir.z * walkSpeed;
    bot.vel.y += PhysicsManager.gravity * dt;

    const res = PhysicsManager.moveActor(bot.pos, bot.vel, bot.width, bot.height, false, dt);
    bot.mesh.position.copy(res.pos);

    // Rotate bot mesh face direction
    bot.aimDir.copy(steerDir);
    const targetYaw = Math.atan2(steerDir.x, steerDir.z);
    bot.yaw = THREE.MathUtils.lerp(bot.yaw, targetYaw, 6.0 * dt);
    bot.mesh.rotation.y = bot.yaw;
  }

  // B. Investigate sound location
  executeInvestigate(bot, dt) {
    if (!bot.investigatePos) {
      bot.state = 'patrol';
      return;
    }

    const target = bot.investigatePos.clone();
    target.y = bot.pos.y;

    const dist = bot.pos.distanceTo(target);
    if (dist < 2.0) {
      // sound spot searched, return to patrol
      bot.investigatePos = null;
      bot.state = 'patrol';
      return;
    }

    const steerDir = new THREE.Vector3().subVectors(target, bot.pos).normalize();
    const runSpeed = bot.difficulty === 'easy' ? 3.5 : 5.0;
    
    bot.vel.x = steerDir.x * runSpeed;
    bot.vel.z = steerDir.z * runSpeed;
    bot.vel.y += PhysicsManager.gravity * dt;

    const res = PhysicsManager.moveActor(bot.pos, bot.vel, bot.width, bot.height, false, dt);
    bot.mesh.position.copy(res.pos);

    bot.aimDir.copy(steerDir);
    const targetYaw = Math.atan2(steerDir.x, steerDir.z);
    bot.yaw = THREE.MathUtils.lerp(bot.yaw, targetYaw, 7.0 * dt);
    bot.mesh.rotation.y = bot.yaw;
  }

  // C. Chase Player in Line of Sight
  executeChase(bot, player, dt) {
    // Steer directly towards player
    const steerDir = new THREE.Vector3().subVectors(player.pos, bot.pos).normalize();
    const runSpeed = bot.difficulty === 'easy' ? 4.0 : 6.0;

    bot.vel.x = steerDir.x * runSpeed;
    bot.vel.z = steerDir.z * runSpeed;
    bot.vel.y += PhysicsManager.gravity * dt;

    const res = PhysicsManager.moveActor(bot.pos, bot.vel, bot.width, bot.height, false, dt);
    bot.mesh.position.copy(res.pos);

    // Aim eyes directly at player
    bot.aimDir.copy(steerDir);
    const targetYaw = Math.atan2(steerDir.x, steerDir.z);
    bot.yaw = THREE.MathUtils.lerp(bot.yaw, targetYaw, 10.0 * dt);
    bot.mesh.rotation.y = bot.yaw;

    // Transition to shoot if close enough and delay expired
    const dist = bot.pos.distanceTo(player.pos);
    if (dist < 38.0 && bot.shootDelayTimer <= 0) {
      bot.state = 'shooting';
      bot.strafingTimer = 0.5 + Math.random() * 1.5;
    }
  }

  // D. Shoot Player while strafing/crouching
  executeShooting(bot, player, dt) {
    const diff = new THREE.Vector3().subVectors(player.pos, bot.pos);
    const dist = diff.length();
    
    // Stop chasing, strafe left/right to throw off player aim
    bot.strafingTimer -= dt;
    if (bot.strafingTimer <= 0) {
      bot.strafingTimer = 0.8 + Math.random() * 1.5;
      bot.strafingDir = Math.random() > 0.5 ? 1 : -1;
    }

    const forward = diff.clone().normalize();
    // right vector
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    
    let strafeSpeed = bot.difficultyValue * 1.2; // Nightmare strafes faster!
    if (bot.difficulty === 'nightmare' && Math.random() > 0.95) {
      // dynamic crouch toggle
      bot.isCrouched = !bot.isCrouched;
    }

    bot.vel.x = right.x * bot.strafingDir * strafeSpeed;
    bot.vel.z = right.z * bot.strafingDir * strafeSpeed;
    bot.vel.y += PhysicsManager.gravity * dt;

    const res = PhysicsManager.moveActor(bot.pos, bot.vel, bot.width, bot.height, bot.isCrouched, dt);
    bot.mesh.position.copy(res.pos);

    // Aim gun directly at Player eyes
    const playerEye = player.pos.clone().add(new THREE.Vector3(0, player.isCrouching ? 0.8 : 1.6, 0));
    const aimVec = new THREE.Vector3().subVectors(playerEye, bot.eyePos).normalize();
    bot.aimDir.copy(aimVec);

    const targetYaw = Math.atan2(aimVec.x, aimVec.z);
    bot.yaw = THREE.MathUtils.lerp(bot.yaw, targetYaw, 15.0 * dt);
    bot.mesh.rotation.y = bot.yaw;

    // Trigger Gunfire shooting pulls
    bot.isShooting = true;

    // Check if target ran too far or out of LOS
    if (dist > 50.0 || !this.checkLineOfSight(bot, player)) {
      bot.isShooting = false;
      bot.state = 'chasing';
    }
  }

  // E. Retreat to cover node when low health
  executeCoverRetreat(bot, player, dt) {
    if (MapManager.waypoints.length === 0) return;

    const targetWp = MapManager.waypoints[bot.targetWaypointIdx];
    if (!targetWp) {
      bot.state = 'patrol';
      return;
    }

    const targetPos = targetWp.pos.clone();
    targetPos.y = bot.pos.y;

    const dist = bot.pos.distanceTo(targetPos);
    if (dist < 1.0) {
      // Arrived! Stay in cover, reload weapon
      bot.vel.set(0, 0, 0);
      bot.isShooting = false;

      // if player pushes cover, flee or shoot back
      if (this.checkLineOfSight(bot, player)) {
        bot.state = 'shooting';
      }
      return;
    }

    const steerDir = new THREE.Vector3().subVectors(targetPos, bot.pos).normalize();
    const speed = 7.0; // sprint to cover
    
    bot.vel.x = steerDir.x * speed;
    bot.vel.z = steerDir.z * speed;
    bot.vel.y += PhysicsManager.gravity * dt;

    const res = PhysicsManager.moveActor(bot.pos, bot.vel, bot.width, bot.height, false, dt);
    bot.mesh.position.copy(res.pos);

    bot.aimDir.copy(steerDir);
    const targetYaw = Math.atan2(steerDir.x, steerDir.z);
    bot.yaw = THREE.MathUtils.lerp(bot.yaw, targetYaw, 12.0 * dt);
    bot.mesh.rotation.y = bot.yaw;
  }

  // F. Erratic wandering when flashbanged
  executeBlindWalk(bot, dt) {
    bot.isShooting = false;

    // walk slowly in erratic loops
    const wanderSpeed = 1.5;
    
    bot.yaw += (Math.random() - 0.5) * 4 * dt; // shake head
    
    bot.vel.x = Math.sin(bot.yaw) * wanderSpeed;
    bot.vel.z = Math.cos(bot.yaw) * wanderSpeed;
    bot.vel.y += PhysicsManager.gravity * dt;

    const res = PhysicsManager.moveActor(bot.pos, bot.vel, bot.width, bot.height, false, dt);
    bot.mesh.position.copy(res.pos);

    bot.mesh.rotation.y = bot.yaw;
  }

  // ----------------------------------------------------
  // Sensing calculations
  // ----------------------------------------------------
  
  // Sight: checks if player is in bot's sight frustum and un-occluded by walls
  checkLineOfSight(bot, player) {
    const diff = new THREE.Vector3().subVectors(player.pos, bot.pos);
    const dist = diff.length();
    
    const maxSight = bot.difficulty === 'easy' ? 38.0 : (bot.difficulty === 'medium' ? 60.0 : (bot.difficulty === 'hard' ? 85.0 : 150.0));
    if (dist > maxSight) return false;

    // Angle check (FOV angle: bot looks forward, player direction must be in front)
    const normalizedDiff = diff.clone().normalize();
    const dot = bot.aimDir.dot(normalizedDiff);
    
    // bot view angle approx 100 degrees
    if (dot < 0.35 && bot.state !== 'chasing' && bot.state !== 'shooting') {
      return false; // out of side-eyes sight
    }

    // Occlusion raycast test
    const raycastTargets = [{
      id: 'player',
      min: new THREE.Vector3(player.pos.x - player.width, player.pos.y, player.pos.z - player.width),
      max: new THREE.Vector3(player.pos.x + player.width, player.pos.y + player.height, player.pos.z + player.width),
      isBot: false
    }];

    const hit = PhysicsManager.castRay(bot.eyePos, normalizedDiff, dist + 0.5, raycastTargets, 0);
    return (hit && hit.type === 'player');
  }

  // ----------------------------------------------------
  // Navigation / Graph Search Helpers
  // ----------------------------------------------------
  getNewWaypoint(currIdx) {
    const currWp = MapManager.waypoints[currIdx];
    if (currWp && currWp.neighbors.length > 0) {
      return currWp.neighbors[Math.floor(Math.random() * currWp.neighbors.length)];
    }
    return Math.floor(Math.random() * MapManager.waypoints.length);
  }

  // Find a cover waypoint that is hidden from player position
  getCoverWaypoint(botPos, playerPos) {
    let bestWp = 0;
    let maxSafety = -Infinity;

    MapManager.waypoints.forEach((wp, idx) => {
      // Safety factor = distance from player - (LOS check from player to node)
      const distToPlayer = wp.pos.distanceTo(playerPos);
      
      // Perform quick raycast from player eyes to cover node
      const dir = new THREE.Vector3().subVectors(wp.pos, playerPos).normalize();
      const hit = PhysicsManager.castRay(playerPos, dir, distToPlayer, [], 0);
      
      const isOccluded = (hit && hit.type === 'environment');
      let safetyScore = distToPlayer;
      if (isOccluded) safetyScore += 100; // occluded nodes are extremely preferred covers!
      
      const distToBot = wp.pos.distanceTo(botPos);
      safetyScore -= distToBot * 0.45; // prioritize close-by covers

      if (safetyScore > maxSafety) {
        maxSafety = safetyScore;
        bestWp = idx;
      }
    });

    return bestWp;
  }

  // ----------------------------------------------------
  // Lifecycle removals & respawns
  // ----------------------------------------------------
  removeBot(bot, scene) {
    scene.remove(bot.mesh);
    bot.isShooting = false;
  }

  respawnBot(bot, spawnPos, scene) {
    bot.health = 100;
    bot.state = 'patrol';
    bot.pos.copy(spawnPos);
    bot.mesh.position.copy(spawnPos);
    
    scene.add(bot.mesh);

    // Pick new waypoints
    bot.currentWaypointIdx = Math.floor(Math.random() * MapManager.waypoints.length);
    bot.targetWaypointIdx = this.getNewWaypoint(bot.currentWaypointIdx);
  }
}

export default new AIManager();
