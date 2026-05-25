import * as THREE from 'three';

class PhysicsManager {
  constructor() {
    this.staticBoxes = []; // Array of { min, max, material }
    this.gravity = -26.0;   // m/s^2
  }

  // Clear collision grid
  clear() {
    this.staticBoxes = [];
  }

  // Add static box obstacle
  addBox(minX, minY, minZ, maxX, maxY, maxZ, material = 'concrete') {
    this.staticBoxes.push({
      min: new THREE.Vector3(minX, minY, minZ),
      max: new THREE.Vector3(maxX, maxY, maxZ),
      material: material
    });
  }

  // Check if player bounding box is intersecting with any static box
  checkOverlap(pos, halfWidth, height, crouched = false) {
    const playerMin = new THREE.Vector3(pos.x - halfWidth, pos.y, pos.z - halfWidth);
    const playerMax = new THREE.Vector3(pos.x + halfWidth, pos.y + (crouched ? 1.0 : height), pos.z + halfWidth);

    for (let box of this.staticBoxes) {
      if (playerMax.x > box.min.x && playerMin.x < box.max.x &&
          playerMax.y > box.min.y && playerMin.y < box.max.y &&
          playerMax.z > box.min.z && playerMin.z < box.max.z) {
        return box;
      }
    }
    return null;
  }

  // Move player and resolve collisions axis-by-axis
  moveActor(pos, vel, halfWidth, height, crouched, dt) {
    const nextPos = pos.clone();
    let onGround = false;
    let hitWall = false;

    // 1. Move along Y-axis (vertical)
    nextPos.y += vel.y * dt;
    let collisionY = this.checkOverlap(nextPos, halfWidth, height, crouched);
    if (collisionY) {
      if (vel.y < 0) { // falling down
        nextPos.y = collisionY.max.y;
        vel.y = 0;
        onGround = true;
      } else if (vel.y > 0) { // hitting ceiling
        nextPos.y = collisionY.min.y - (crouched ? 1.0 : height);
        vel.y = 0;
      }
    }

    // 2. Move along X-axis
    nextPos.x += vel.x * dt;
    let collisionX = this.checkOverlap(nextPos, halfWidth, height, crouched);
    if (collisionX) {
      // Step up behavior (can we scale a tiny ledge < 0.5 units?)
      const stepUpHeight = collisionX.max.y - pos.y;
      if (stepUpHeight > 0 && stepUpHeight <= 0.45 && vel.y <= 0) {
        // Test if stepping up is safe
        const testPos = nextPos.clone();
        testPos.y += stepUpHeight + 0.01;
        if (!this.checkOverlap(testPos, halfWidth, height, crouched)) {
          nextPos.y += stepUpHeight + 0.01;
        } else {
          // Push back
          if (vel.x > 0) nextPos.x = collisionX.min.x - halfWidth - 0.001;
          else nextPos.x = collisionX.max.x + halfWidth + 0.001;
          vel.x = 0;
          hitWall = true;
        }
      } else {
        // standard block
        if (vel.x > 0) nextPos.x = collisionX.min.x - halfWidth - 0.001;
        else nextPos.x = collisionX.max.x + halfWidth + 0.001;
        vel.x = 0;
        hitWall = true;
      }
    }

    // 3. Move along Z-axis
    nextPos.z += vel.z * dt;
    let collisionZ = this.checkOverlap(nextPos, halfWidth, height, crouched);
    if (collisionZ) {
      // Step up behavior
      const stepUpHeight = collisionZ.max.y - pos.y;
      if (stepUpHeight > 0 && stepUpHeight <= 0.45 && vel.y <= 0) {
        const testPos = nextPos.clone();
        testPos.y += stepUpHeight + 0.01;
        if (!this.checkOverlap(testPos, halfWidth, height, crouched)) {
          nextPos.y += stepUpHeight + 0.01;
        } else {
          if (vel.z > 0) nextPos.z = collisionZ.min.z - halfWidth - 0.001;
          else nextPos.z = collisionZ.max.z + halfWidth + 0.001;
          vel.z = 0;
          hitWall = true;
        }
      } else {
        if (vel.z > 0) nextPos.z = collisionZ.min.z - halfWidth - 0.001;
        else nextPos.z = collisionZ.max.z + halfWidth + 0.001;
        vel.z = 0;
        hitWall = true;
      }
    }

    // Double check ground status (slight projection down)
    if (!onGround) {
      const groundCheckPos = nextPos.clone();
      groundCheckPos.y -= 0.01;
      const groundCollision = this.checkOverlap(groundCheckPos, halfWidth, height, crouched);
      if (groundCollision && vel.y <= 0) {
        onGround = true;
        vel.y = 0;
        nextPos.y = groundCollision.max.y;
      }
    }

    return { pos: nextPos, onGround, hitWall };
  }

  // Raycast solver: returns nearest hit with environment or target boxes
  // targets: Array of { id, min, max, isBot, isHead, health, damageCallback }
  castRay(origin, direction, range = 100, targets = [], penetrationCount = 0) {
    const ray = new THREE.Ray(origin, direction);
    let nearestHit = null;
    let nearestDist = Infinity;
    
    // 1. Raycast static environment boxes
    for (let box of this.staticBoxes) {
      const b3 = new THREE.Box3(box.min, box.max);
      const intersectionPoint = new THREE.Vector3();
      
      if (ray.intersectBox(b3, intersectionPoint)) {
        const dist = origin.distanceTo(intersectionPoint);
        if (dist < nearestDist && dist <= range) {
          nearestDist = dist;
          nearestHit = {
            type: 'environment',
            point: intersectionPoint.clone(),
            normal: this.getBoxNormal(intersectionPoint, b3),
            material: box.material,
            dist: dist
          };
        }
      }
    }

    // 2. Raycast Dynamic targets (bots or players)
    for (let target of targets) {
      const b3 = new THREE.Box3(target.min, target.max);
      const intersectionPoint = new THREE.Vector3();

      if (ray.intersectBox(b3, intersectionPoint)) {
        const dist = origin.distanceTo(intersectionPoint);
        if (dist < nearestDist && dist <= range) {
          // Check if headshot
          // A target box height starts from min.y to max.y
          // Head is defined as the top 18% of the bounding box
          const height = target.max.y - target.min.y;
          const headHeightY = target.max.y - (height * 0.18);
          const isHeadshot = intersectionPoint.y >= headHeightY;

          // Check if limb shot (bottom 30% of box)
          const limbHeightY = target.min.y + (height * 0.3);
          const isLimb = intersectionPoint.y <= limbHeightY;

          nearestDist = dist;
          nearestHit = {
            type: target.isBot ? 'bot' : 'player',
            targetId: target.id,
            point: intersectionPoint.clone(),
            normal: this.getBoxNormal(intersectionPoint, b3),
            isHeadshot: isHeadshot,
            isLimb: isLimb,
            dist: dist
          };
        }
      }
    }

    // 3. Optional Wall penetration support
    if (nearestHit && nearestHit.type === 'environment' && penetrationCount > 0 && nearestDist < range) {
      // Cast a small ray from inside the wall to find where it exits
      const exitOrigin = nearestHit.point.clone().add(direction.clone().multiplyScalar(0.2));
      const nextRange = range - nearestDist;
      
      const subHit = this.castRay(exitOrigin, direction, nextRange, targets, penetrationCount - 1);
      if (subHit) {
        subHit.penetrated = true;
        subHit.damageFactor = 0.5; // lose half damage on wall bang
        return subHit;
      }
    }

    return nearestHit;
  }

  // Calculate surface normal of box at intersection point
  getBoxNormal(point, box3) {
    const normal = new THREE.Vector3();
    const eps = 0.005;

    if (Math.abs(point.x - box3.min.x) < eps) normal.set(-1, 0, 0);
    else if (Math.abs(point.x - box3.max.x) < eps) normal.set(1, 0, 0);
    else if (Math.abs(point.y - box3.min.y) < eps) normal.set(0, -1, 0);
    else if (Math.abs(point.y - box3.max.y) < eps) normal.set(0, 1, 0);
    else if (Math.abs(point.z - box3.min.z) < eps) normal.set(0, 0, -1);
    else if (Math.abs(point.z - box3.max.z) < eps) normal.set(0, 0, 1);
    else normal.set(0, 1, 0); // fallback

    return normal;
  }

  // Grenade bouncing physics loop
  // grenade: { pos, vel, radius, restitution }
  updateGrenadePhysics(grenade, dt) {
    // Apply gravity
    grenade.vel.y += this.gravity * dt;

    // Apply translation
    const nextPos = grenade.pos.clone().add(grenade.vel.clone().multiplyScalar(dt));
    let hasCollided = false;

    // AABB checks for grenade sphere (simple radius push)
    for (let box of this.staticBoxes) {
      // Find closest point on box to grenade center
      const closestPoint = new THREE.Vector3(
        Math.max(box.min.x, Math.min(nextPos.x, box.max.x)),
        Math.max(box.min.y, Math.min(nextPos.y, box.max.y)),
        Math.max(box.min.z, Math.min(nextPos.z, box.max.z))
      );

      const dist = nextPos.distanceTo(closestPoint);
      if (dist < grenade.radius) {
        // Collision detected! Reflect velocity
        const box3 = new THREE.Box3(box.min, box.max);
        const normal = this.getBoxNormal(closestPoint, box3);

        // Position pushback
        grenade.pos.copy(closestPoint).add(normal.clone().multiplyScalar(grenade.radius + 0.001));

        // Bounce reflection vector: v = v - 2 * (v . n) * n
        const dot = grenade.vel.dot(normal);
        grenade.vel.sub(normal.clone().multiplyScalar(2 * dot));

        // Restitution & Friction
        grenade.vel.multiplyScalar(grenade.restitution || 0.5);
        
        // Damp horizontal sliding friction on ground
        if (normal.y > 0.7) {
          grenade.vel.x *= 0.8;
          grenade.vel.z *= 0.8;
        }

        hasCollided = true;
        grenade.lastMaterial = box.material;
        break;
      }
    }

    if (!hasCollided) {
      grenade.pos.copy(nextPos);
    }

    // Check if it's practically stopped on ground
    const speed = grenade.vel.length();
    const isStopped = speed < 0.25;
    
    return { hasCollided, isStopped };
  }
}

export default new PhysicsManager();
