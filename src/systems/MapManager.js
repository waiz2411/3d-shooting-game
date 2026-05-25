import * as THREE from 'three';
import PhysicsManager from '../engine/PhysicsManager';
import TextureGenerator from './TextureGenerator';

class MapManager {
  constructor() {
    this.currentMap = 'desert';
    this.mapGroup = null;

    // Waypoints for AI Pathfinding Graph
    // Each waypoint: { pos: THREE.Vector3, neighbors: [indices], type: 'cover' | 'sniper' | 'patrol' }
    this.waypoints = [];
    this.playerSpawns = [];
    this.botSpawns = [];
  }

  // Generate complete map geometry & collision
  generateMap(mapType, scene) {
    this.currentMap = mapType;

    // 1. Remove old map group if exists
    if (this.mapGroup) {
      scene.remove(this.mapGroup);
    }
    
    this.mapGroup = new THREE.Group();
    scene.add(this.mapGroup);

    // Clear Physics collisions
    PhysicsManager.clear();

    // 2. Select procedurally generated textures
    let textureFloor, textureWall, textureObstacle;

    if (mapType === 'desert') {
      textureFloor = TextureGenerator.getDesertStone();
      textureWall = TextureGenerator.getDesertStone();
      textureObstacle = TextureGenerator.getWoodenCrate();
    } else if (mapType === 'warehouse') {
      textureFloor = TextureGenerator.getIndustrialMetal();
      textureWall = TextureGenerator.getIndustrialMetal();
      textureObstacle = TextureGenerator.getWoodenCrate();
    } else if (mapType === 'snow') {
      textureFloor = TextureGenerator.getSnowTile();
      textureWall = TextureGenerator.getDesertStone(); // plaster/concrete
      textureObstacle = TextureGenerator.getWoodenCrate();
    } else if (mapType === 'urban') {
      textureFloor = TextureGenerator.getUrbanAsphalt();
      textureWall = TextureGenerator.getUrbanBrick();
      textureObstacle = TextureGenerator.getIndustrialMetal();
    } else { // 'training'
      textureFloor = TextureGenerator.getSnowTile(); // grid-like
      textureWall = TextureGenerator.getDesertStone();
      textureObstacle = TextureGenerator.getTargetBoard();
    }

    // Wrap Repeat wrapping for textures to look clean
    [textureFloor, textureWall, textureObstacle].forEach(tex => {
      if (tex) {
        tex.repeat.set(1, 1);
        tex.needsUpdate = true;
      }
    });

    // 3. Construct specific Map layout geometries
    if (mapType === 'desert') {
      this.buildDesertMap(textureFloor, textureWall, textureObstacle);
    } else if (mapType === 'warehouse') {
      this.buildWarehouseMap(textureFloor, textureWall, textureObstacle);
    } else if (mapType === 'snow') {
      this.buildSnowMap(textureFloor, textureWall, textureObstacle);
    } else if (mapType === 'urban') {
      this.buildUrbanMap(textureFloor, textureWall, textureObstacle);
    } else {
      this.buildTrainingMap(textureFloor, textureWall, textureObstacle);
    }
  }

  // Create Textured Solid Box (Mesh + Physics collision AABB)
  createSolidBox(w, h, l, x, y, z, texture, matType = 'concrete', emissiveColor = null) {
    const geometry = new THREE.BoxGeometry(w, h, l);
    
    // Scale texture repeating relative to box sizes to prevent stretching!
    const texCopy = texture.clone();
    texCopy.wrapS = THREE.RepeatWrapping;
    texCopy.wrapT = THREE.RepeatWrapping;
    
    // approximate repeat frequency (e.g. 1 tile per 4 meters)
    texCopy.repeat.set(Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(l / 4)));
    texCopy.needsUpdate = true;

    const materialParams = {
      map: texCopy,
      roughness: matType === 'metal' ? 0.4 : 0.8,
      metalness: matType === 'metal' ? 0.85 : 0.1
    };

    if (emissiveColor) {
      materialParams.emissive = new THREE.Color(emissiveColor);
      materialParams.emissiveIntensity = 1.6;
    }

    const material = new THREE.MeshStandardMaterial(materialParams);

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y + h / 2, z); // pivot at base
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    
    this.mapGroup.add(mesh);

    // Register collision to PhysicsManager
    PhysicsManager.addBox(
      x - w / 2, 
      y, 
      z - l / 2, 
      x + w / 2, 
      y + h, 
      z + l / 2,
      matType
    );

    return mesh;
  }

  // -----------------------------------------------------------------
  // MAP 1: Dust Desert City
  // -----------------------------------------------------------------
  buildDesertMap(floorTex, wallTex, crateTex) {
    // Floor
    this.createSolidBox(80, 0.5, 80, 0, -0.5, 0, floorTex, 'sand');

    // Surrounding boundary walls
    this.createSolidBox(80, 15, 2, 0, 0, 40, wallTex, 'concrete');
    this.createSolidBox(80, 15, 2, 0, 0, -40, wallTex, 'concrete');
    this.createSolidBox(2, 15, 80, 40, 0, 0, wallTex, 'concrete');
    this.createSolidBox(2, 15, 80, -40, 0, 0, wallTex, 'concrete');

    // Central marketplace area structures
    this.createSolidBox(12, 6, 12, 0, 0, 0, wallTex, 'concrete'); // Central Block
    this.createSolidBox(4, 2.5, 4, -4, 0, 14, crateTex, 'wood');  // Marketplace crates
    this.createSolidBox(3, 1.5, 3, -2, 0, 18, crateTex, 'wood');
    this.createSolidBox(3, 1.5, 3, 5, 0, -12, crateTex, 'wood');

    // Sniper Alleys / Corridors
    this.createSolidBox(25, 8, 8, -25, 0, -20, wallTex, 'concrete'); // Left building
    this.createSolidBox(25, 8, 8, 25, 0, -20, wallTex, 'concrete');  // Right building
    this.createSolidBox(15, 8, 25, -28, 0, 18, wallTex, 'concrete'); // Bottom-left arch
    this.createSolidBox(15, 8, 25, 28, 0, 18, wallTex, 'concrete');  // Bottom-right arch

    // Archway structure in the middle
    this.createSolidBox(14, 5, 3, 0, 4, 18, wallTex, 'concrete'); // Elevated arch beam
    this.createSolidBox(3, 5, 3, -5.5, 0, 18, wallTex, 'concrete'); // Arch pillar 1
    this.createSolidBox(3, 5, 3, 5.5, 0, 18, wallTex, 'concrete');  // Arch pillar 2

    // Tunnels structures
    this.createSolidBox(30, 4, 4, 0, 0, -30, wallTex, 'concrete'); // Back tunnel wall
    this.createSolidBox(30, 4, 1, 0, 4, -30, wallTex, 'concrete'); // Tunnel roof

    // Spawns
    this.playerSpawns = [
      { pos: new THREE.Vector3(0, 0.1, 32), yaw: 0 },
      { pos: new THREE.Vector3(-30, 0.1, 30), yaw: Math.PI / 4 }
    ];
    this.botSpawns = [
      { pos: new THREE.Vector3(-32, 0.1, -32) },
      { pos: new THREE.Vector3(32, 0.1, -32) },
      { pos: new THREE.Vector3(0, 0.1, -22) },
      { pos: new THREE.Vector3(28, 0.1, 10) },
      { pos: new THREE.Vector3(-28, 0.1, 10) }
    ];

    // Waypoints for AI patrol
    this.waypoints = [
      { pos: new THREE.Vector3(0, 0.1, 32), neighbors: [1, 2], type: 'patrol' },
      { pos: new THREE.Vector3(-28, 0.1, 28), neighbors: [0, 3], type: 'patrol' },
      { pos: new THREE.Vector3(28, 0.1, 28), neighbors: [0, 4], type: 'patrol' },
      { pos: new THREE.Vector3(-28, 0.1, -5), neighbors: [1, 5, 7], type: 'cover' },
      { pos: new THREE.Vector3(28, 0.1, -5), neighbors: [2, 6, 7], type: 'cover' },
      { pos: new THREE.Vector3(-32, 0.1, -32), neighbors: [3, 8], type: 'sniper' },
      { pos: new THREE.Vector3(32, 0.1, -32), neighbors: [4, 8], type: 'sniper' },
      { pos: new THREE.Vector3(0, 0.1, 10), neighbors: [3, 4, 9], type: 'patrol' },
      { pos: new THREE.Vector3(0, 0.1, -32), neighbors: [5, 6, 9], type: 'patrol' },
      { pos: new THREE.Vector3(0, 0.1, -12), neighbors: [7, 8], type: 'cover' }
    ];
  }

  // -----------------------------------------------------------------
  // MAP 2: Industrial Warehouse
  // -----------------------------------------------------------------
  buildWarehouseMap(floorTex, wallTex, crateTex) {
    // Floor
    this.createSolidBox(70, 0.5, 70, 0, -0.5, 0, floorTex, 'metal');

    // Surrounding Warehouse boundaries
    this.createSolidBox(70, 18, 2, 0, 0, 35, wallTex, 'metal');
    this.createSolidBox(70, 18, 2, 0, 0, -35, wallTex, 'metal');
    this.createSolidBox(2, 18, 70, 35, 0, 0, wallTex, 'metal');
    this.createSolidBox(2, 18, 70, -35, 0, 0, wallTex, 'metal');

    // Elevated Steel Catwalks (Players can walk on top of boxes & slopes)
    // Floor level platforms
    this.createSolidBox(12, 3.5, 12, -18, 0, -18, wallTex, 'metal'); // platforms
    this.createSolidBox(12, 3.5, 12, 18, 0, -18, wallTex, 'metal');
    this.createSolidBox(12, 3.5, 12, -18, 0, 18, wallTex, 'metal');
    this.createSolidBox(12, 3.5, 12, 18, 0, 18, wallTex, 'metal');

    // Catwalk bridges (connecting platforms)
    this.createSolidBox(24, 0.3, 4, 0, 3.5, -18, floorTex, 'metal'); // Back catwalk
    this.createSolidBox(24, 0.3, 4, 0, 3.5, 18, floorTex, 'metal');  // Front catwalk
    this.createSolidBox(4, 0.3, 24, -18, 3.5, 0, floorTex, 'metal');  // Left catwalk
    this.createSolidBox(4, 0.3, 24, 18, 3.5, 0, floorTex, 'metal');   // Right catwalk

    // Ramps/Slopes leading up (procedural stepped layers for simple box physics climb!)
    for (let step = 0; step < 7; step++) {
      const sh = 0.5; // step height
      const sw = 2.0; // step length
      // Left ramp rising up from Z=10 to Z=-12
      this.createSolidBox(4, sh * (step + 1), sw, -18, 0, 10 - step * sw, floorTex, 'metal');
      // Right ramp rising up from Z=-10 to Z=12
      this.createSolidBox(4, sh * (step + 1), sw, 18, 0, -10 + step * sw, floorTex, 'metal');
    }

    // Shipping Containers (Red, Blue, Green blocks)
    const redMat = TextureGenerator.getIndustrialMetal();
    this.createSolidBox(6, 4.5, 12, -5, 0, 5, redMat, 'metal');   // Red container
    this.createSolidBox(6, 4.5, 12, 5, 0, -5, redMat, 'metal');   // Blue/Green container
    
    // Catwalk generator crates
    this.createSolidBox(3, 2.5, 3, 0, 3.8, 18, crateTex, 'wood');
    this.createSolidBox(3, 2.5, 3, -18, 3.8, -18, crateTex, 'wood');

    // Spawns
    this.playerSpawns = [
      { pos: new THREE.Vector3(-25, 0.1, 25), yaw: Math.PI / 4 }
    ];
    this.botSpawns = [
      { pos: new THREE.Vector3(25, 0.1, -25) },
      { pos: new THREE.Vector3(-25, 3.8, -18) }, // Spawn on catwalk platform!
      { pos: new THREE.Vector3(25, 3.8, 18) },   // Spawn on catwalk platform!
      { pos: new THREE.Vector3(0, 0.1, 24) },
      { pos: new THREE.Vector3(-8, 0.1, -8) }
    ];

    // Waypoints including elevated vertical nodes
    this.waypoints = [
      { pos: new THREE.Vector3(-25, 0.1, 25), neighbors: [3, 4], type: 'patrol' },
      { pos: new THREE.Vector3(-18, 3.8, 18), neighbors: [2, 5], type: 'patrol' }, // high platform
      { pos: new THREE.Vector3(0, 3.8, 18), neighbors: [1, 9], type: 'patrol' },   // high catwalk
      { pos: new THREE.Vector3(18, 3.8, 18), neighbors: [2, 8], type: 'sniper' },  // high platform
      { pos: new THREE.Vector3(0, 0.1, 24), neighbors: [0, 7], type: 'patrol' },
      { pos: new THREE.Vector3(-18, 3.8, -18), neighbors: [1, 6], type: 'sniper' }, // high platform
      { pos: new THREE.Vector3(0, 3.8, -18), neighbors: [5, 9], type: 'patrol' },   // high catwalk
      { pos: new THREE.Vector3(-5, 0.1, 5), neighbors: [4, 8], type: 'cover' },
      { pos: new THREE.Vector3(5, 0.1, -5), neighbors: [3, 7], type: 'cover' },
      { pos: new THREE.Vector3(0, 3.8, 0), neighbors: [2, 6], type: 'patrol' }
    ];
  }

  // -----------------------------------------------------------------
  // MAP 3: Snow Military Base
  // -----------------------------------------------------------------
  buildSnowMap(floorTex, wallTex, crateTex) {
    // Floor
    this.createSolidBox(80, 0.5, 80, 0, -0.5, 0, floorTex, 'snow');

    // Surrounding snow mountains / boundaries
    this.createSolidBox(80, 14, 4, 0, 0, 40, floorTex, 'snow');
    this.createSolidBox(80, 14, 4, 0, 0, -40, floorTex, 'snow');
    this.createSolidBox(4, 14, 80, 40, 0, 0, floorTex, 'snow');
    this.createSolidBox(4, 14, 80, -40, 0, 0, floorTex, 'snow');

    // Watchtower ladder-scaffold (central observation post)
    // 3 tiered blocks forming tower
    this.createSolidBox(8, 5, 8, 0, 0, 0, wallTex, 'concrete'); // tower base
    this.createSolidBox(6, 4.5, 6, 0, 5, 0, wallTex, 'concrete'); // mid tower
    this.createSolidBox(4, 3.5, 4, 0, 9.5, 0, wallTex, 'concrete'); // crow nest sniper

    // Ladder steps up watchtower
    for (let step = 0; step < 10; step++) {
      this.createSolidBox(2, 0.5 * (step + 1), 0.8, -4.5, 0, -3 + step * 0.6, wallTex, 'concrete');
    }

    // Concrete Barracks / Bunkers (L-shaped blocks with rooms)
    this.createSolidBox(16, 5, 8, -25, 0, -22, wallTex, 'concrete'); // North bunker
    this.createSolidBox(8, 5, 16, -33, 0, -10, wallTex, 'concrete');
    
    this.createSolidBox(16, 5, 8, 25, 0, 22, wallTex, 'concrete');  // South barracks
    this.createSolidBox(8, 5, 16, 33, 0, 10, wallTex, 'concrete');

    // Radar dish base
    this.createSolidBox(6, 3, 6, 25, 0, -25, wallTex, 'concrete');

    // Snow boulders / cover
    this.createSolidBox(4, 2.5, 4, -12, 0, 15, floorTex, 'snow');
    this.createSolidBox(3, 2, 3, -15, 0, 12, floorTex, 'snow');
    
    this.createSolidBox(5, 3, 5, 12, 0, -15, floorTex, 'snow');

    // Spawns
    this.playerSpawns = [
      { pos: new THREE.Vector3(-28, 0.1, 28), yaw: Math.PI / 4 }
    ];
    this.botSpawns = [
      { pos: new THREE.Vector3(25, 0.1, -15) },
      { pos: new THREE.Vector3(0, 9.6, 0) },   // Spawn inside watchtower crow's nest! AWP bot dream!
      { pos: new THREE.Vector3(-25, 0.1, -10) },
      { pos: new THREE.Vector3(28, 0.1, 10) },
      { pos: new THREE.Vector3(0, 0.1, -25) }
    ];

    // Waypoints
    this.waypoints = [
      { pos: new THREE.Vector3(-28, 0.1, 28), neighbors: [1, 5], type: 'patrol' },
      { pos: new THREE.Vector3(-12, 0.1, 15), neighbors: [0, 2], type: 'cover' },
      { pos: new THREE.Vector3(0, 0.1, 12), neighbors: [1, 3, 7], type: 'patrol' },
      { pos: new THREE.Vector3(12, 0.1, 15), neighbors: [2, 4], type: 'cover' },
      { pos: new THREE.Vector3(28, 0.1, 10), neighbors: [3, 6], type: 'patrol' },
      { pos: new THREE.Vector3(-25, 0.1, -10), neighbors: [0, 8], type: 'cover' },
      { pos: new THREE.Vector3(25, 0.1, -15), neighbors: [4, 9], type: 'cover' },
      { pos: new THREE.Vector3(0, 9.6, 0), neighbors: [2], type: 'sniper' }, // Top tower nest
      { pos: new THREE.Vector3(-25, 0.1, -25), neighbors: [5, 9], type: 'patrol' },
      { pos: new THREE.Vector3(25, 0.1, -25), neighbors: [6, 8], type: 'sniper' }
    ];
  }

  // -----------------------------------------------------------------
  // MAP 4: Urban City
  // -----------------------------------------------------------------
  buildUrbanMap(floorTex, wallTex, crateTex) {
    // Floor (Asphalt street grid)
    this.createSolidBox(80, 0.5, 80, 0, -0.5, 0, floorTex, 'concrete');

    // Surrounding city high-rise facades
    this.createSolidBox(80, 28, 4, 0, 0, 40, wallTex, 'concrete');
    this.createSolidBox(80, 28, 4, 0, 0, -40, wallTex, 'concrete');
    this.createSolidBox(4, 28, 80, 40, 0, 0, wallTex, 'concrete');
    this.createSolidBox(4, 28, 80, -40, 0, 0, wallTex, 'concrete');

    // Apartment buildings blockades
    this.createSolidBox(18, 12, 18, -25, 0, -25, wallTex, 'concrete'); // Left building
    this.createSolidBox(18, 12, 18, 25, 0, -25, wallTex, 'concrete');  // Right building
    this.createSolidBox(18, 12, 18, -25, 0, 25, wallTex, 'concrete');  // Bottom building 1
    this.createSolidBox(18, 12, 18, 25, 0, 25, wallTex, 'concrete');   // Bottom building 2

    // Central Subway Tunnel access block (high concrete block)
    this.createSolidBox(12, 5, 12, 0, 0, 0, wallTex, 'concrete');

    // Neon signs sticking out of central Subway block (visual polish!)
    const neonPink = TextureGenerator.getIndustrialMetal(); // placeholder
    this.createSolidBox(0.2, 2.5, 5, -6.1, 1.5, 0, neonPink, 'concrete', 0xff00ff); // Glowing Neon Pink Sign
    this.createSolidBox(5, 2.5, 0.2, 0, 1.5, 6.1, neonPink, 'concrete', 0x00ffff); // Glowing Neon Cyan Sign

    // Abandoned Cars / Buses blocks (asphalt cover)
    const carTex = TextureGenerator.getIndustrialMetal();
    this.createSolidBox(5, 2.0, 9, -8, 0, -14, carTex, 'metal'); // Abandoned bus
    this.createSolidBox(4, 1.6, 7, 10, 0, 12, carTex, 'metal');  // Police car
    this.createSolidBox(4, 1.5, 4, 0, 0, -18, crateTex, 'wood');

    // Spawns
    this.playerSpawns = [
      { pos: new THREE.Vector3(0, 0.1, 30), yaw: 0 }
    ];
    this.botSpawns = [
      { pos: new THREE.Vector3(-30, 0.1, 0) },
      { pos: new THREE.Vector3(30, 0.1, 0) },
      { pos: new THREE.Vector3(-25, 0.1, -12) },
      { pos: new THREE.Vector3(25, 0.1, 12) },
      { pos: new THREE.Vector3(0, 0.1, -28) }
    ];

    // Waypoints
    this.waypoints = [
      { pos: new THREE.Vector3(0, 0.1, 30), neighbors: [1, 2], type: 'patrol' },
      { pos: new THREE.Vector3(-30, 0.1, 0), neighbors: [0, 3, 5], type: 'patrol' },
      { pos: new THREE.Vector3(30, 0.1, 0), neighbors: [0, 4, 6], type: 'patrol' },
      { pos: new THREE.Vector3(-25, 0.1, -12), neighbors: [1, 7], type: 'cover' },
      { pos: new THREE.Vector3(25, 0.1, 12), neighbors: [2, 8], type: 'cover' },
      { pos: new THREE.Vector3(-10, 0.1, 15), neighbors: [1, 8], type: 'cover' },
      { pos: new THREE.Vector3(10, 0.1, -15), neighbors: [2, 7], type: 'cover' },
      { pos: new THREE.Vector3(0, 0.1, -28), neighbors: [3, 6], type: 'patrol' },
      { pos: new THREE.Vector3(0, 0.1, 14), neighbors: [5, 4], type: 'patrol' }
    ];
  }

  // -----------------------------------------------------------------
  // MAP 5: Training Ground
  // -----------------------------------------------------------------
  buildTrainingMap(floorTex, wallTex, targetTex) {
    // Floor
    this.createSolidBox(60, 0.5, 60, 0, -0.5, 0, floorTex, 'concrete');

    // Boundaries
    this.createSolidBox(60, 8, 2, 0, 0, 30, wallTex, 'concrete');
    this.createSolidBox(60, 8, 2, 0, 0, -30, wallTex, 'concrete');
    this.createSolidBox(2, 8, 60, 30, 0, 0, wallTex, 'concrete');
    this.createSolidBox(2, 8, 60, -30, 0, 0, wallTex, 'concrete');

    // Firing Range partitions (walls split lanes)
    for (let lane = 0; lane < 4; lane++) {
      const lx = -18 + lane * 12;
      this.createSolidBox(0.4, 3.5, 16, lx, 0, -10, wallTex, 'concrete'); // lane dividers
      
      // Target stand board at end of each lane!
      this.createSolidBox(2.2, 3.2, 0.2, lx + 2.5, 0, -20, targetTex, 'wood');
    }

    // Shooting range counters
    this.createSolidBox(45, 1.2, 2.5, 0, 0, 5, wallTex, 'concrete'); // bench

    // Obstacle testing barriers (for jumping & crouching course)
    this.createSolidBox(6, 1.1, 4, -18, 0, 18, wallTex, 'concrete'); // Jump over barrier
    this.createSolidBox(6, 2.2, 4, 0, 1.2, 18, wallTex, 'concrete'); // crouch under barrier

    // Spawns
    this.playerSpawns = [
      { pos: new THREE.Vector3(0, 0.1, 24), yaw: 0 }
    ];
    this.botSpawns = [
      // Practice target bots spawn behind benches in lanes!
      { pos: new THREE.Vector3(-15, 0.1, -18) },
      { pos: new THREE.Vector3(-3, 0.1, -18) },
      { pos: new THREE.Vector3(9, 0.1, -18) },
      { pos: new THREE.Vector3(21, 0.1, -18) }
    ];

    // Waypoints
    this.waypoints = [
      { pos: new THREE.Vector3(0, 0.1, 24), neighbors: [1, 2], type: 'patrol' },
      { pos: new THREE.Vector3(-18, 0.1, 18), neighbors: [0, 3], type: 'cover' },
      { pos: new THREE.Vector3(18, 0.1, 18), neighbors: [0, 4], type: 'cover' },
      { pos: new THREE.Vector3(-15, 0.1, 0), neighbors: [1, 5], type: 'patrol' },
      { pos: new THREE.Vector3(15, 0.1, 0), neighbors: [2, 6], type: 'patrol' },
      { pos: new THREE.Vector3(-15, 0.1, -18), neighbors: [3], type: 'patrol' },
      { pos: new THREE.Vector3(15, 0.1, -18), neighbors: [4], type: 'patrol' }
    ];
  }

  // Spawns getters
  getPlayerSpawn() {
    if (this.playerSpawns.length > 0) {
      return this.playerSpawns[Math.floor(Math.random() * this.playerSpawns.length)];
    }
    return { pos: new THREE.Vector3(0, 0.1, 20), yaw: 0 };
  }

  getBotSpawn(index) {
    if (this.botSpawns.length > 0) {
      return this.botSpawns[index % this.botSpawns.length];
    }
    return { pos: new THREE.Vector3(0, 0.1, -20) };
  }

  getSurfaceMaterial(pos) {
    // Check box immediately below pos.y
    const b = PhysicsManager.checkOverlap(
      new THREE.Vector3(pos.x, pos.y - 0.05, pos.z),
      0.4,
      0.2,
      false
    );
    return b ? b.material : 'concrete';
  }

  // Coordinate overlay data to paint dynamic 2D canvas minimap
  getMinimapOverlayData() {
    // Export normalized boxes coordinates relative to map limits
    const limits = this.currentMap === 'warehouse' ? 35 : 40;
    
    return {
      limits,
      boxes: PhysicsManager.staticBoxes.map(b => ({
        min: { x: b.min.x, z: b.min.z },
        max: { x: b.max.x, z: b.max.z },
        material: b.material
      })),
      waypoints: this.waypoints.map(w => ({ x: w.pos.x, z: w.pos.z }))
    };
  }
}

export default new MapManager();
