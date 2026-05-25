import * as THREE from 'three';
import TextureGenerator from './TextureGenerator';
import SoundManager from '../engine/SoundManager';

class WeaponManager {
  constructor() {
    this.weaponsConfig = {
      ak47: { name: 'AK-47', type: 'rifle', ammo: 30, maxAmmo: 30, reservoir: 90, fireRate: 0.1, damage: 36, range: 100, recoilKick: 0.08, spraySize: 0.035, spread: 0.005, penetration: 1, reloadTime: 2.2, skinColor: '#cc6600', scale: { w: 0.12, h: 0.2, l: 1.2 } },
      m4a1: { name: 'M4A1', type: 'rifle', ammo: 30, maxAmmo: 30, reservoir: 90, fireRate: 0.085, damage: 32, range: 90, recoilKick: 0.05, spraySize: 0.02, spread: 0.003, penetration: 1, reloadTime: 2.0, skinColor: '#003366', scale: { w: 0.1, h: 0.18, l: 1.1 } },
      scar: { name: 'SCAR-H', type: 'rifle', ammo: 20, maxAmmo: 20, reservoir: 60, fireRate: 0.12, damage: 45, range: 120, recoilKick: 0.07, spraySize: 0.025, spread: 0.002, penetration: 2, reloadTime: 2.4, skinColor: '#c2b280', scale: { w: 0.11, h: 0.22, l: 1.15 } },
      awp: { name: 'AWP Sniper', type: 'sniper', ammo: 5, maxAmmo: 5, reservoir: 15, fireRate: 1.5, damage: 115, range: 250, recoilKick: 0.35, spraySize: 0.09, spread: 0.0001, penetration: 3, reloadTime: 3.2, skinColor: '#2d5a27', scale: { w: 0.14, h: 0.25, l: 1.6 } },
      glock: { name: 'Glock-18', type: 'pistol', ammo: 20, maxAmmo: 20, reservoir: 80, fireRate: 0.15, damage: 18, range: 45, recoilKick: 0.03, spraySize: 0.015, spread: 0.015, penetration: 0, reloadTime: 1.4, skinColor: '#1a1a1a', scale: { w: 0.08, h: 0.14, l: 0.45 } },
      deagle: { name: 'Desert Eagle', type: 'pistol', ammo: 7, maxAmmo: 7, reservoir: 35, fireRate: 0.4, damage: 55, range: 75, recoilKick: 0.14, spraySize: 0.06, spread: 0.008, penetration: 2, reloadTime: 1.8, skinColor: '#d4af37', scale: { w: 0.1, h: 0.16, l: 0.55 } },
      shotgun: { name: 'Pump Shotgun', type: 'shotgun', ammo: 8, maxAmmo: 8, reservoir: 24, fireRate: 0.8, damage: 12, range: 25, recoilKick: 0.22, spraySize: 0.12, spread: 0.06, penetration: 0, reloadTime: 2.8, skinColor: '#4f5b66', scale: { w: 0.12, h: 0.18, l: 1.0 } },
      vector: { name: 'KRISS Vector', type: 'smg', ammo: 33, maxAmmo: 33, reservoir: 99, fireRate: 0.05, damage: 20, range: 40, recoilKick: 0.03, spraySize: 0.015, spread: 0.008, penetration: 0, reloadTime: 1.6, skinColor: '#333333', scale: { w: 0.09, h: 0.24, l: 0.7 } },
      ump45: { name: 'UMP-45', type: 'smg', ammo: 25, maxAmmo: 25, reservoir: 75, fireRate: 0.10, damage: 25, range: 50, recoilKick: 0.045, spraySize: 0.018, spread: 0.006, penetration: 0, reloadTime: 1.9, skinColor: '#2b2b2b', scale: { w: 0.1, h: 0.2, l: 0.8 } },
      m249: { name: 'M249 LMG', type: 'lmg', ammo: 100, maxAmmo: 100, reservoir: 100, fireRate: 0.075, damage: 30, range: 80, recoilKick: 0.09, spraySize: 0.045, spread: 0.01, penetration: 1, reloadTime: 4.5, skinColor: '#4b5320', scale: { w: 0.16, h: 0.26, l: 1.3 } }
    };

    this.activeSlot = 0; // 0 = primary, 1 = secondary, 2 = knife/grenade
    this.loadout = [
      { id: 'ak47', ammo: 30, maxAmmo: 30, reservoir: 90 },
      { id: 'glock', ammo: 20, maxAmmo: 20, reservoir: 80 },
      { id: 'frag', ammo: 1 } // Frag Grenade
    ];

    this.grenadesList = ['frag', 'smoke', 'flash', 'molotov'];
    this.activeGrenadeIdx = 0;

    // View Model Group containing Hands + Gun Mesh
    this.viewModelGroup = null;
    this.gunMeshGroup = null;
    this.leftArm = null;
    this.rightArm = null;

    // Animations states
    this.coolDownTimer = 0;
    this.reloadTimer = 0;
    this.inspectTimer = 0;
    this.switchTimer = 0;

    this.currentBobTime = 0;
    this.recoilDisplacement = new THREE.Vector3();
    this.recoilRotation = new THREE.Vector3();

    // Default rest positions in first-person (right side offset)
    this.restPosition = new THREE.Vector3(0.28, -0.32, -0.45);
    this.adsPosition = new THREE.Vector3(0.0, -0.16, -0.3); // center screen

    this.scene = null;
    this.camera = null;
    
    this.activeSkin = 'classic'; // classic, gold, red_camo, carbon
  }

  init(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    
    // Create viewport hands group attached directly to the camera!
    this.viewModelGroup = new THREE.Group();
    this.camera.add(this.viewModelGroup);
    
    this.resetLoadout();
  }

  setSkin(skinName) {
    this.activeSkin = skinName;
    this.buildViewModel();
  }

  resetLoadout(primaryId = 'ak47', secondaryId = 'glock', grenadeType = 'frag') {
    const primCfg = this.weaponsConfig[primaryId];
    const secCfg = this.weaponsConfig[secondaryId];

    this.loadout = [
      { id: primaryId, ammo: primCfg.maxAmmo, maxAmmo: primCfg.maxAmmo, reservoir: primCfg.reservoir },
      { id: secondaryId, ammo: secCfg.maxAmmo, maxAmmo: secCfg.maxAmmo, reservoir: secCfg.reservoir },
      { id: grenadeType, ammo: 1 }
    ];

    this.activeSlot = 0;
    this.coolDownTimer = 0;
    this.reloadTimer = 0;
    this.inspectTimer = 0;
    this.switchTimer = 0.25; // short transition delay

    this.buildViewModel();
  }

  getCurrentWeapon() {
    const item = this.loadout[this.activeSlot];
    if (item && this.weaponsConfig[item.id]) {
      return {
        ...this.weaponsConfig[item.id],
        ammo: item.ammo,
        reservoir: item.reservoir
      };
    }
    return null; // knife/unarmed
  }

  getCurrentGrenadeType() {
    const item = this.loadout[2];
    return item ? item.id : null;
  }

  getLoadout() {
    return this.loadout.map(item => {
      const cfg = this.weaponsConfig[item.id];
      return {
        id: item.id,
        name: cfg ? cfg.name : item.id.toUpperCase(),
        ammo: item.ammo,
        maxAmmo: cfg ? cfg.maxAmmo : 0
      };
    });
  }

  // Swap weapons
  switchWeapon(slot = -1) {
    if (this.reloadTimer > 0) return; // can't switch during reload

    if (slot === -1) {
      // Toggle loop
      this.activeSlot = (this.activeSlot + 1) % 3;
    } else {
      this.activeSlot = Math.max(0, Math.min(2, slot));
    }

    // Switch anim timer
    this.switchTimer = 0.35;
    this.inspectTimer = 0;
    this.coolDownTimer = 0.2;
    
    // Switch sound
    SoundManager.playReloadClick('bolt_pull');

    this.buildViewModel();
  }

  cycleGrenades() {
    if (this.activeSlot !== 2) return;
    
    this.activeGrenadeIdx = (this.activeGrenadeIdx + 1) % this.grenadesList.length;
    this.loadout[2].id = this.grenadesList[this.activeGrenadeIdx];
    this.switchWeapon(2);
  }

  canFire() {
    return (
      this.coolDownTimer <= 0 &&
      this.reloadTimer <= 0 &&
      this.switchTimer <= 0 &&
      this.activeSlot !== 2 && // can't shoot grenade slot
      this.loadout[this.activeSlot].ammo > 0
    );
  }

  consumeAmmo() {
    const current = this.loadout[this.activeSlot];
    current.ammo--;

    // Auto-reload trigger if empty
    if (current.ammo <= 0) {
      setTimeout(() => this.reload(), 150);
    }

    const cfg = this.weaponsConfig[current.id];
    this.coolDownTimer = cfg.fireRate;

    // Recoil kick displacement (pushes weapon backwards and up)
    this.recoilDisplacement.set(
      (Math.random() - 0.5) * cfg.recoilKick * 0.2,
      cfg.recoilKick * 0.3,
      cfg.recoilKick * 0.95
    );
    this.recoilRotation.set(
      cfg.recoilKick * 1.5,
      (Math.random() - 0.5) * cfg.recoilKick * 0.8,
      0
    );
  }

  reload() {
    const item = this.loadout[this.activeSlot];
    if (!item) return;

    const cfg = this.weaponsConfig[item.id];
    if (!cfg || item.ammo >= cfg.maxAmmo || item.reservoir <= 0) return;

    this.reloadTimer = cfg.reloadTime;
    this.inspectTimer = 0;

    // Phased Reload SFX triggers
    SoundManager.playReloadClick('mag_out');
    
    setTimeout(() => {
      if (this.reloadTimer > 0) SoundManager.playReloadClick('mag_in');
    }, cfg.reloadTime * 1000 * 0.4);

    setTimeout(() => {
      if (this.reloadTimer > 0) SoundManager.playReloadClick('bolt_pull');
    }, cfg.reloadTime * 1000 * 0.75);
  }

  inspect() {
    if (this.reloadTimer > 0 || this.switchTimer > 0 || this.coolDownTimer > 0) return;
    this.inspectTimer = 2.5; // 2.5s inspect duration
  }

  // -----------------------------------------------------------------
  // ViewModel Mesh Assembly (Procedural Hands + Weapons)
  // -----------------------------------------------------------------
  buildViewModel() {
    if (!this.viewModelGroup) return;

    // Clear old VM meshes
    while (this.viewModelGroup.children.length > 0) {
      this.viewModelGroup.remove(this.viewModelGroup.children[0]);
    }

    const currentItem = this.loadout[this.activeSlot];
    if (!currentItem) return;

    const cfg = this.weaponsConfig[currentItem.id];
    
    // 1. Create Weapon mesh group
    this.gunMeshGroup = new THREE.Group();
    this.viewModelGroup.add(this.gunMeshGroup);

    if (this.activeSlot === 2) {
      // Build Grenade mesh in hand
      this.buildGrenadeMesh(currentItem.id);
      return;
    }

    if (!cfg) return;

    // Assemble Gun primitives
    const matMetal = new THREE.MeshStandardMaterial({ 
      color: 0x1c2022, 
      roughness: 0.45, 
      metalness: 0.85
    });

    // Customizable Skin material for Receiver
    let matReceiver;
    if (this.activeSkin === 'gold') {
      matReceiver = new THREE.MeshStandardMaterial({
        color: 0xd4af37, // gold
        roughness: 0.15,
        metalness: 0.95
      });
    } else if (this.activeSkin === 'red_camo') {
      matReceiver = new THREE.MeshStandardMaterial({
        map: TextureGenerator.getCamoPattern('urban'),
        color: 0xcc3333, // red camouflaged overlay
        roughness: 0.5,
        metalness: 0.3
      });
    } else if (this.activeSkin === 'carbon') {
      matReceiver = new THREE.MeshStandardMaterial({
        map: TextureGenerator.getWeaponMetal(),
        roughness: 0.6,
        metalness: 0.5
      });
    } else { // 'classic'
      // Styled color from config
      matReceiver = new THREE.MeshStandardMaterial({
        color: new THREE.Color(cfg.skinColor),
        roughness: 0.6,
        metalness: 0.35
      });
    }

    // A. Main body receiver box
    const receiverGeom = new THREE.BoxGeometry(cfg.scale.w, cfg.scale.h, cfg.scale.l * 0.45);
    const receiver = new THREE.Mesh(receiverGeom, matReceiver);
    receiver.position.set(0, 0, -cfg.scale.l * 0.1);
    this.gunMeshGroup.add(receiver);

    // B. Barrel cylinder
    const barrelLength = cfg.scale.l * 0.55;
    const barrelGeom = new THREE.CylinderGeometry(cfg.scale.w * 0.3, cfg.scale.w * 0.3, barrelLength, 6);
    barrelGeom.rotateX(Math.PI / 2); // point forward
    const barrel = new THREE.Mesh(barrelGeom, matMetal);
    barrel.position.set(0, cfg.scale.h * 0.15, -cfg.scale.l * 0.5);
    this.gunMeshGroup.add(barrel);

    // C. Grip handle diagonal
    const gripGeom = new THREE.BoxGeometry(cfg.scale.w * 0.8, cfg.scale.h * 0.65, cfg.scale.w * 0.8);
    gripGeom.rotateX(Math.PI / 8); // slant back
    const grip = new THREE.Mesh(gripGeom, matMetal);
    grip.position.set(0, -cfg.scale.h * 0.55, -cfg.scale.l * 0.05);
    this.gunMeshGroup.add(grip);

    // D. Magazine curved box (rifles / smg)
    if (cfg.type === 'rifle' || cfg.type === 'smg') {
      const magGeom = new THREE.BoxGeometry(cfg.scale.w * 0.7, cfg.scale.h * 0.7, cfg.scale.w * 1.3);
      magGeom.rotateX(-Math.PI / 10);
      const mag = new THREE.Mesh(magGeom, matMetal);
      mag.position.set(0, -cfg.scale.h * 0.65, -cfg.scale.l * 0.28);
      this.gunMeshGroup.add(mag);
      this.magazineMesh = mag; // anchor pointer to slide out during reload
    }

    // E. Scope (AWP sniper only)
    if (cfg.type === 'sniper') {
      const scopeTube = new THREE.CylinderGeometry(0.04, 0.04, 0.55, 6);
      scopeTube.rotateX(Math.PI / 2);
      const scope = new THREE.Mesh(scopeTube, matMetal);
      scope.position.set(0, cfg.scale.h * 0.6, -cfg.scale.l * 0.25);
      
      const lensRing = new THREE.CylinderGeometry(0.06, 0.06, 0.08, 6);
      lensRing.rotateX(Math.PI / 2);
      const ringBack = new THREE.Mesh(lensRing, matMetal);
      ringBack.position.set(0, cfg.scale.h * 0.6, -cfg.scale.l * 0.25 + 0.25);
      
      this.gunMeshGroup.add(scope);
      this.gunMeshGroup.add(ringBack);
    }

    // Build procedural blocky human hands
    this.buildHumanArms();
  }

  // Small Grenade mesh displayed inside active hand
  buildGrenadeMesh(type) {
    const grenGroup = new THREE.Group();
    this.gunMeshGroup.add(grenGroup);

    let color = 0x4f5320; // olive green
    if (type === 'flash') color = 0xcccccc;
    if (type === 'smoke') color = 0x444444;
    if (type === 'molotov') color = 0xff6600;

    const mat = new THREE.MeshStandardMaterial({ 
      color, 
      roughness: 0.6,
      metalness: 0.4
    });

    if (type === 'molotov') {
      // Bottle mesh
      const botGeom = new THREE.CylinderGeometry(0.05, 0.05, 0.35, 6);
      const bottle = new THREE.Mesh(botGeom, mat);
      bottle.position.set(0, 0, 0);

      // cloth rag
      const ragGeom = new THREE.BoxGeometry(0.03, 0.15, 0.03);
      const ragMat = new THREE.MeshBasicMaterial({ color: 0xffddaa });
      const rag = new THREE.Mesh(ragGeom, ragMat);
      rag.position.set(0, 0.2, 0);

      grenGroup.add(bottle);
      grenGroup.add(rag);
    } else {
      // Rounded sphere
      const sphereGeom = new THREE.SphereGeometry(0.12, 8, 8);
      const grenade = new THREE.Mesh(sphereGeom, mat);
      grenGroup.add(grenade);

      // pin ring
      const pinGeom = new THREE.TorusGeometry(0.03, 0.01, 4, 8);
      const pin = new THREE.Mesh(pinGeom, new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.9 }));
      pin.position.set(0, 0.14, 0.05);
      grenGroup.add(pin);
    }

    this.buildHumanArms(true); // hands only grenade
  }

  // Draw procedural Soldier sleeves + gloves
  buildHumanArms(isGrenade = false) {
    const sleeveCamo = TextureGenerator.getCamoPattern('wood');
    const sleeveMat = new THREE.MeshStandardMaterial({
      map: sleeveCamo,
      roughness: 0.8,
      metalness: 0.05
    });

    const gloveMat = new THREE.MeshStandardMaterial({
      color: 0x222222, // black carbon glove
      roughness: 0.8,
      metalness: 0.1
    });

    // Left Arm Box
    const armGeom = new THREE.BoxGeometry(0.08, 0.08, 0.45);
    const gloveGeom = new THREE.BoxGeometry(0.09, 0.09, 0.09);

    this.leftArm = new THREE.Group();
    const lSleeve = new THREE.Mesh(armGeom, sleeveMat);
    const lGlove = new THREE.Mesh(gloveGeom, gloveMat);
    lSleeve.position.set(0, 0, 0.1);
    lGlove.position.set(0, 0, -0.15);
    this.leftArm.add(lSleeve);
    this.leftArm.add(lGlove);
    
    // PositionLeft Arm
    this.leftArm.position.set(isGrenade ? -0.18 : -0.22, isGrenade ? -0.25 : -0.2, -0.2);
    this.viewModelGroup.add(this.leftArm);

    // Right Arm Box
    this.rightArm = new THREE.Group();
    const rSleeve = new THREE.Mesh(armGeom, sleeveMat);
    const rGlove = new THREE.Mesh(gloveGeom, gloveMat);
    rSleeve.position.set(0, 0, 0.1);
    rGlove.position.set(0, 0, -0.15);
    this.rightArm.add(rSleeve);
    this.rightArm.add(rGlove);

    // Position Right Arm
    this.rightArm.position.set(isGrenade ? 0.15 : 0.22, -0.25, -0.2);
    this.viewModelGroup.add(this.rightArm);
  }

  // Get active local camera coordinates of barrel for muzzle flashes
  getMuzzlePosition() {
    if (!this.camera) return new THREE.Vector3();
    
    // approximate muzzle end point in camera local coords
    const localMuzz = new THREE.Vector3(0.2, -0.18, -0.9);
    
    if (this.camera.zoom > 1.5) {
      // ADS centering
      localMuzz.set(0.0, -0.1, -1.1);
    }
    
    return localMuzz.applyMatrix4(this.camera.matrixWorld);
  }

  // -----------------------------------------------------------------
  // Animation Updaters Tick
  // -----------------------------------------------------------------
  update(camera, isFiring, isAiming, isSprinting, isGrounded, dt) {
    if (!this.viewModelGroup) return;

    // Decay timers
    if (this.coolDownTimer > 0) this.coolDownTimer -= dt;
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        // Complete reload refill!
        const item = this.loadout[this.activeSlot];
        const cfg = this.weaponsConfig[item.id];
        
        const needed = cfg.maxAmmo - item.ammo;
        const transfer = Math.min(needed, item.reservoir);
        
        item.ammo += transfer;
        item.reservoir -= transfer;
      }
    }
    if (this.inspectTimer > 0) this.inspectTimer -= dt;
    if (this.switchTimer > 0) this.switchTimer -= dt;

    // Camera Zoom FOV (Aim Down Sights zoom)
    const targetFOV = (isAiming && this.reloadTimer <= 0 && this.activeSlot !== 2) 
      ? (this.getCurrentWeapon().type === 'sniper' ? 14.0 : 45.0) 
      : 75.0;
      
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFOV, 16.0 * dt);
    camera.updateProjectionMatrix();

    // Determine current position / rotation
    const animPos = new THREE.Vector3();
    const animRot = new THREE.Vector3();

    // Lerp recoil springs decay
    this.recoilDisplacement.multiplyScalar(Math.pow(0.08, dt)); // fast spring reset
    this.recoilRotation.multiplyScalar(Math.pow(0.05, dt));

    // Bobbing variables
    if (isGrounded && camera.parent && camera.parent.parent) {
      const speed = camera.parent.parent.player.vel.length();
      if (speed > 0.1) {
        const freq = isSprinting ? 14.0 : (isAiming ? 4.0 : 9.0);
        const amp = isSprinting ? 0.055 : (isAiming ? 0.004 : 0.018);
        
        this.currentBobTime += freq * dt;
        
        animPos.x += Math.sin(this.currentBobTime * 0.5) * amp * 0.8;
        animPos.y += Math.abs(Math.sin(this.currentBobTime)) * amp * 0.5;
      } else {
        this.currentBobTime = 0;
      }
    }

    // ADS alignment
    const targetRest = (isAiming && this.reloadTimer <= 0 && this.activeSlot !== 2) ? this.adsPosition : this.restPosition;
    animPos.add(targetRest);

    // Apply Switch Pull-up animation
    if (this.switchTimer > 0) {
      const progress = this.switchTimer / 0.35; // 0 to 1
      animPos.y -= Math.sin(progress * Math.PI * 0.5) * 0.65;
      animRot.x -= progress * 0.85;
    }

    // Apply Reload Translation animations
    if (this.reloadTimer > 0) {
      const totalReload = this.getCurrentWeapon().reloadTime;
      const progress = this.reloadTimer / totalReload; // 1 down to 0
      
      // Dip gun down and tilt sideways
      animPos.y -= Math.sin(progress * Math.PI) * 0.28;
      animPos.z += Math.sin(progress * Math.PI) * 0.1;
      animRot.z -= Math.sin(progress * Math.PI) * 0.5;
      animRot.x -= Math.sin(progress * Math.PI) * 0.2;

      // animate magazine slide-out
      if (this.magazineMesh) {
        if (progress > 0.35 && progress < 0.65) {
          const magOutProgress = (progress - 0.35) / 0.3; // 1 down to 0
          this.magazineMesh.position.y = -0.15 - magOutProgress * 0.3;
        } else {
          this.magazineMesh.position.y = -0.15;
        }
      }
    }

    // Apply Inspect rotation animations
    if (this.inspectTimer > 0) {
      const progress = this.inspectTimer / 2.5; // 1 down to 0
      
      animPos.x -= Math.sin(progress * Math.PI * 2) * 0.15;
      animRot.y += Math.sin(progress * Math.PI * 2) * 0.9;
      animRot.x += Math.sin(progress * Math.PI) * 0.35;
      animRot.z += Math.sin(progress * Math.PI) * 0.3;
    }

    // Apply Recoil offset addition
    animPos.add(this.recoilDisplacement);
    animRot.add(this.recoilRotation);

    // Apply final transformation updates to Gun Group
    if (this.gunMeshGroup) {
      this.gunMeshGroup.position.copy(animPos);
      
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(animRot.x, animRot.y, animRot.z, 'YXZ'));
      this.gunMeshGroup.quaternion.copy(q);
    }

    // Left Arm supporting weapon tracking lerp
    if (this.leftArm && this.rightArm) {
      if (isAiming) {
        this.leftArm.position.set(-0.08, -0.22, -0.22);
        this.rightArm.position.set(0.08, -0.22, -0.22);
      } else {
        this.leftArm.position.set(-0.2, -0.23, -0.22);
        this.rightArm.position.set(0.2, -0.23, -0.22);
      }
    }
  }
}

export default new WeaponManager();
