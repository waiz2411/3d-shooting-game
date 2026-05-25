import * as THREE from 'three';

class TextureGenerator {
  constructor() {
    this.textures = {};
  }

  // Helper to create a canvas texture
  createCanvasTexture(width, height, drawCallback) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    
    drawCallback(ctx, width, height);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  // 1. Warm Desert Sandstone (Map 1)
  getDesertStone() {
    if (this.textures.desertStone) return this.textures.desertStone;

    this.textures.desertStone = this.createCanvasTexture(512, 512, (ctx, w, h) => {
      // Base color
      ctx.fillStyle = '#d2b48c'; // tan/sand
      ctx.fillRect(0, 0, w, h);

      // Noise and sand grains
      for (let i = 0; i < 8000; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const size = Math.random() * 2 + 1;
        const brightness = Math.random() * 30 - 15;
        
        ctx.fillStyle = `rgba(${210 + brightness}, ${180 + brightness}, ${140 + brightness}, 0.6)`;
        ctx.fillRect(x, y, size, size);
      }

      // Stone seams / blocks
      ctx.strokeStyle = 'rgba(80, 60, 40, 0.4)';
      ctx.lineWidth = 4;
      
      // Horizontal brick lines
      for (let y = 0; y <= h; y += 128) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Vertical offset brick lines
      for (let row = 0; row < 4; row++) {
        const y = row * 128 + 64;
        const offset = (row % 2) * 128;
        for (let x = offset; x <= w + 128; x += 256) {
          ctx.beginPath();
          ctx.moveTo(x % w, row * 128);
          ctx.lineTo(x % w, (row + 1) * 128);
          ctx.stroke();
        }
      }

      // Dirt spots / weathering
      for (let i = 0; i < 40; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = Math.random() * 60 + 10;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, 'rgba(100, 70, 40, 0.25)');
        grad.addColorStop(1, 'rgba(100, 70, 40, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    return this.textures.desertStone;
  }

  // 2. Rusted Industrial Metal (Map 2)
  getIndustrialMetal() {
    if (this.textures.industrialMetal) return this.textures.industrialMetal;

    this.textures.industrialMetal = this.createCanvasTexture(512, 512, (ctx, w, h) => {
      // Base steel color
      ctx.fillStyle = '#4f5b66';
      ctx.fillRect(0, 0, w, h);

      // Metallic noise
      for (let i = 0; i < 15000; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const len = Math.random() * 8 + 2;
        const bright = Math.random() * 40 - 20;
        ctx.fillStyle = `rgba(${79 + bright}, ${91 + bright}, ${102 + bright}, 0.5)`;
        ctx.fillRect(x, y, len, 1); // horizontal streaks
      }

      // Panel borders / seams
      ctx.strokeStyle = 'rgba(20, 25, 30, 0.7)';
      ctx.lineWidth = 5;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      // Highlight inner borders
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 2;
      ctx.strokeRect(5, 5, w - 10, h - 10);

      // Bolts on corners
      const boltPositions = [
        [32, 32], [w - 32, 32], [32, h - 32], [w - 32, h - 32],
        [w / 2 - 32, 32], [w / 2 + 32, 32], [w / 2 - 32, h - 32], [w / 2 + 32, h - 32]
      ];
      
      boltPositions.forEach(([bx, by]) => {
        // Bolt circle
        ctx.fillStyle = '#343d46';
        ctx.beginPath();
        ctx.arc(bx, by, 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, by, 8, 0, Math.PI * 2);
        ctx.stroke();

        // Cross slit
        ctx.strokeStyle = '#232830';
        ctx.beginPath();
        ctx.moveTo(bx - 4, by - 4);
        ctx.lineTo(bx + 4, by + 4);
        ctx.stroke();
      });

      // Rust streaks
      for (let i = 0; i < 20; i++) {
        const rx = Math.random() * w;
        const ry = Math.random() * h * 0.5;
        const len = Math.random() * 120 + 30;
        const width = Math.random() * 12 + 4;

        const rustGrad = ctx.createLinearGradient(rx, ry, rx, ry + len);
        rustGrad.addColorStop(0, 'rgba(139, 69, 19, 0.7)'); // rust brown
        rustGrad.addColorStop(0.3, 'rgba(160, 82, 45, 0.4)');
        rustGrad.addColorStop(1, 'rgba(160, 82, 45, 0)');

        ctx.fillStyle = rustGrad;
        ctx.beginPath();
        ctx.moveTo(rx - width / 2, ry);
        ctx.lineTo(rx + width / 2, ry);
        ctx.lineTo(rx + 1, ry + len);
        ctx.closePath();
        ctx.fill();
      }
    });

    return this.textures.industrialMetal;
  }

  // 3. Snow Tiles (Map 3)
  getSnowTile() {
    if (this.textures.snowTile) return this.textures.snowTile;

    this.textures.snowTile = this.createCanvasTexture(512, 512, (ctx, w, h) => {
      // Ice-blue / snow white gradient
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#f0f8ff'); // Alice Blue
      bgGrad.addColorStop(1, '#e0eeee');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Crystalline sparkles
      for (let i = 0; i < 6000; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = Math.random() * 1.5;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft snow bumps / drifts
      for (let i = 0; i < 30; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = Math.random() * 90 + 40;
        const softGrad = ctx.createRadialGradient(x, y, 0, x, y, r);
        softGrad.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
        softGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = softGrad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crushed snow/ice tile lines
      ctx.strokeStyle = 'rgba(180, 210, 220, 0.35)';
      ctx.lineWidth = 3;
      
      // Draw grid
      for (let i = 0; i <= w; i += 256) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    });

    return this.textures.snowTile;
  }

  // 4. Tactical Wooden Crates (General Cover)
  getWoodenCrate() {
    if (this.textures.woodenCrate) return this.textures.woodenCrate;

    this.textures.woodenCrate = this.createCanvasTexture(256, 256, (ctx, w, h) => {
      // Wood base
      ctx.fillStyle = '#8b5a2b'; // dark wood
      ctx.fillRect(0, 0, w, h);

      // Inner plank wood color
      ctx.fillStyle = '#cd853f'; // peru wood
      ctx.fillRect(15, 15, w - 30, h - 30);

      // Plank cuts
      ctx.strokeStyle = '#5c3a21'; // dark brown lines
      ctx.lineWidth = 4;
      
      // Diagonal support brace
      ctx.fillStyle = '#a0522d'; // sienna wood
      ctx.beginPath();
      ctx.moveTo(15, 15);
      ctx.lineTo(40, 15);
      ctx.lineTo(w - 15, h - 40);
      ctx.lineTo(w - 15, h - 15);
      ctx.lineTo(w - 40, h - 15);
      ctx.lineTo(15, 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Outer border box
      ctx.strokeRect(15, 15, w - 30, h - 30);
      ctx.strokeRect(1, 1, w - 2, h - 2);

      // Wood grain lines
      ctx.strokeStyle = 'rgba(92, 58, 33, 0.25)';
      ctx.lineWidth = 1.5;
      for (let y = 25; y < h - 25; y += 12) {
        ctx.beginPath();
        ctx.moveTo(25, y + Math.random() * 6 - 3);
        ctx.lineTo(w - 25, y + Math.random() * 6 - 3);
        ctx.stroke();
      }

      // Crate corner nails / rivets
      ctx.fillStyle = '#4f5b66';
      const nails = [
        [22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22],
        [w / 2, 22], [22, h / 2], [w - 22, h / 2], [w / 2, h - 22]
      ];
      nails.forEach(([nx, ny]) => {
        ctx.beginPath();
        ctx.arc(nx, ny, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 1;
        ctx.stroke();
      });
    });

    return this.textures.woodenCrate;
  }

  // 5. Urban Asphalt / Red Brick (Map 4)
  getUrbanBrick() {
    if (this.textures.urbanBrick) return this.textures.urbanBrick;

    this.textures.urbanBrick = this.createCanvasTexture(512, 512, (ctx, w, h) => {
      // Base brick red
      ctx.fillStyle = '#b22222'; // firebrick
      ctx.fillRect(0, 0, w, h);

      // Mortar seams (grey)
      ctx.strokeStyle = '#cccccc';
      ctx.lineWidth = 5;

      const brickH = 32;
      const brickW = 64;

      for (let y = 0; y <= h; y += brickH) {
        // Horizontal grout line
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();

        // Vertical brick splits
        if (y < h) {
          const isShifted = (y / brickH) % 2 === 0;
          const xOffset = isShifted ? brickW / 2 : 0;
          for (let x = xOffset; x <= w + brickW; x += brickW) {
            ctx.beginPath();
            ctx.moveTo(x % w, y);
            ctx.lineTo(x % w, y + brickH);
            ctx.stroke();
          }
        }
      }

      // Brick noise & roughness
      for (let i = 0; i < 5000; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const size = Math.random() * 2 + 1;
        const col = Math.random() * 40 - 20;
        ctx.fillStyle = `rgba(${178 + col}, ${34 + col}, ${34 + col}, 0.5)`;
        ctx.fillRect(x, y, size, size);
      }

      // Black weather streaks / soot
      for (let i = 0; i < 15; i++) {
        const rx = Math.random() * w;
        const ry = Math.random() * h;
        const size = Math.random() * 40 + 10;
        const soot = ctx.createRadialGradient(rx, ry, 0, rx, ry, size);
        soot.addColorStop(0, 'rgba(20, 20, 20, 0.35)');
        soot.addColorStop(1, 'rgba(20, 20, 20, 0)');
        ctx.fillStyle = soot;
        ctx.beginPath();
        ctx.arc(rx, ry, size, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    return this.textures.urbanBrick;
  }

  // Asphalt roads
  getUrbanAsphalt() {
    if (this.textures.urbanAsphalt) return this.textures.urbanAsphalt;

    this.textures.urbanAsphalt = this.createCanvasTexture(512, 512, (ctx, w, h) => {
      // Base asphalt color
      ctx.fillStyle = '#2b2b2b';
      ctx.fillRect(0, 0, w, h);

      // Heavy noise
      for (let i = 0; i < 15000; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const size = Math.random() * 2 + 1;
        const col = Math.random() * 30 - 15;
        ctx.fillStyle = `rgba(${43 + col}, ${43 + col}, ${43 + col}, 0.8)`;
        ctx.fillRect(x, y, size, size);
      }

      // Yellow lane lines in middle (repeated wrapping)
      ctx.fillStyle = '#ffcc00';
      ctx.fillRect(w / 2 - 8, 30, 16, 120);
      ctx.fillRect(w / 2 - 8, 250, 16, 120);
    });

    return this.textures.urbanAsphalt;
  }

  // 6. Shooting Target Bulls-eye (Map 5)
  getTargetBoard() {
    if (this.textures.targetBoard) return this.textures.targetBoard;

    this.textures.targetBoard = this.createCanvasTexture(256, 256, (ctx, w, h) => {
      // Wood base
      ctx.fillStyle = '#deb887'; // burlywood backboard
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;

      // Draw concentric rings
      const rings = [
        { r: 90, color: '#ffffff', pts: 10 },
        { r: 75, color: '#1a1a1a', pts: 20 },
        { r: 60, color: '#3399ff', pts: 40 },
        { r: 45, color: '#ff3333', pts: 60 },
        { r: 30, color: '#ffcc00', pts: 80 },
        { r: 15, color: '#ff3333', pts: 100 } // Bullseye
      ];

      rings.forEach(ring => {
        ctx.fillStyle = ring.color;
        ctx.beginPath();
        ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Print points text in white or black depending on ring color
        if (ring.pts < 100 && ring.r > 20) {
          ctx.fillStyle = ring.color === '#1a1a1a' ? '#ffffff' : '#000000';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ring.pts.toString(), cx, cy - ring.r + 7);
          ctx.fillText(ring.pts.toString(), cx, cy + ring.r - 7);
        }
      });

      // Crosshairs overlays
      ctx.strokeStyle = 'rgba(0,0,0,0.15)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, cy); ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0); ctx.lineTo(cx, h);
      ctx.stroke();
    });

    return this.textures.targetBoard;
  }

  // 7. Tactical Camouflage for Bots & Outfits
  getCamoPattern(type = 'desert') {
    const key = `camo_${type}`;
    if (this.textures[key]) return this.textures[key];

    this.textures[key] = this.createCanvasTexture(256, 256, (ctx, w, h) => {
      let colors;
      if (type === 'snow') {
        colors = ['#ffffff', '#d4e6f1', '#a6acaf', '#566573']; // snow / arctic
      } else if (type === 'urban') {
        colors = ['#2c3e50', '#7f8c8d', '#bdc3c7', '#1a252f']; // grey / midnight
      } else {
        colors = ['#c2b280', '#8b5a2b', '#556b2f', '#4b5320']; // desert / woodland tan-green
      }

      // Base coat
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);

      // Camo organic shapes
      for (let c = 1; c < colors.length; c++) {
        ctx.fillStyle = colors[c];
        for (let i = 0; i < 15; i++) {
          const cx = Math.random() * w;
          const cy = Math.random() * h;
          const r = Math.random() * 40 + 10;
          
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          
          // Warp circle to look organic
          for (let j = 0; j < 6; j++) {
            const angle = (j / 6) * Math.PI * 2;
            const wx = cx + Math.cos(angle) * (r + Math.random() * 20 - 10);
            const wy = cy + Math.sin(angle) * (r + Math.random() * 20 - 10);
            ctx.lineTo(wx, wy);
          }
          
          ctx.closePath();
          ctx.fill();
        }
      }
    });

    return this.textures[key];
  }

  // 8. Weapons Carbon Fiber / Plastic
  getWeaponMetal() {
    if (this.textures.weaponMetal) return this.textures.weaponMetal;

    this.textures.weaponMetal = this.createCanvasTexture(128, 128, (ctx, w, h) => {
      // Charcoal/dark black
      ctx.fillStyle = '#1c2022';
      ctx.fillRect(0, 0, w, h);

      // Carbon weave pattern
      ctx.fillStyle = '#121416';
      for (let y = 0; y < h; y += 4) {
        const offset = (y % 8 === 0) ? 0 : 2;
        for (let x = offset; x < w; x += 4) {
          ctx.fillRect(x, y, 2, 2);
        }
      }

      // Subtle metallic highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 10; i++) {
        const x = Math.random() * w;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + Math.random() * 20, h);
        ctx.stroke();
      }
    });

    return this.textures.weaponMetal;
  }
}

export default new TextureGenerator();
