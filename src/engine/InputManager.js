class InputManager {
  constructor() {
    this.keys = {};
    this.mouse = { x: 0, y: 0, sensitivity: 0.002, adsSensitivityMultiplier: 0.6 };
    this.mouseDelta = { x: 0, y: 0 };
    
    // Action trigger callbacks
    this.onReload = null;
    this.onInspect = null;
    this.onSwitch = null;
    this.onGrenade = null;
    this.onLean = null; // Lean offset direction: -1 (left), 0 (none), 1 (right)
    this.onPauseToggle = null;

    // Shooting & ADS states
    this.isFiring = false;
    this.isAiming = false;

    // Mobile States
    this.isMobile = false;
    this.joystickActive = false;
    this.joystickStart = { x: 0, y: 0 };
    this.joystickPos = { x: 0, y: 0 };
    this.joystickVector = { x: 0, y: 0 }; // -1 to 1 movement values

    this.touchLookActive = false;
    this.touchLookId = null;
    this.touchLookStart = { x: 0, y: 0 };
    
    this.canvasElement = null;
  }

  init(canvasElement) {
    this.canvasElement = canvasElement;
    this.detectDevice();

    // Reset states
    this.keys = {};
    this.mouseDelta = { x: 0, y: 0 };

    if (!this.isMobile) {
      this.setupDesktopListeners();
    } else {
      this.setupMobileListeners();
    }
  }

  detectDevice() {
    const userAgent = navigator.userAgent || navigator.vendor || window.opera;
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.isMobile = /android|iphone|ipad|ipod/i.test(userAgent) || (isTouchDevice && window.innerWidth < 1024);
    console.log(`InputManager detected: ${this.isMobile ? 'Mobile/Touch' : 'Desktop/Mouse'}`);
  }

  setupDesktopListeners() {
    // Keyboard inputs
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys[code] = true;

      // Handle triggers
      if (code === 'KeyR' && this.onReload) this.onReload();
      if (code === 'KeyF' && this.onInspect) this.onInspect();
      if (code === 'KeyG' && this.onGrenade) this.onGrenade();
      if (code === 'Escape' && this.onPauseToggle) {
        e.preventDefault();
        this.onPauseToggle();
      }

      // Quick switch slot keys
      if ((code === 'Digit1' || code === 'Digit2' || code === 'Digit3' || code === 'KeyQ') && this.onSwitch) {
        let slot = 0;
        if (code === 'Digit1') slot = 0; // Primary
        else if (code === 'Digit2') slot = 1; // Pistol
        else if (code === 'Digit3') slot = 2; // Knife/Grenade
        else slot = -1; // Toggle switch
        this.onSwitch(slot);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Mouse PointerLock MouseMove
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvasElement) {
        const sens = this.mouse.sensitivity * (this.isAiming ? this.mouse.adsSensitivityMultiplier : 1.0);
        this.mouseDelta.x += e.movementX * sens;
        this.mouseDelta.y += e.movementY * sens;
      }
    });

    // Mouse Clicks
    window.addEventListener('mousedown', (e) => {
      if (document.pointerLockElement !== this.canvasElement) return;
      
      if (e.button === 0) this.isFiring = true;  // Left click
      if (e.button === 2) this.isAiming = true;  // Right click
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.isFiring = false;
      if (e.button === 2) this.isAiming = false;
    });

    // Prevent context menu on right click
    window.addEventListener('contextmenu', (e) => {
      if (document.pointerLockElement === this.canvasElement) {
        e.preventDefault();
      }
    });
  }

  // Request Pointer Lock on desktop
  requestPointerLock() {
    if (this.isMobile || !this.canvasElement) return;
    this.canvasElement.requestPointerLock();
  }

  // Extract mouse looking and reset delta accumulation
  flushMouseDelta() {
    const delta = { ...this.mouseDelta };
    this.mouseDelta.x = 0;
    this.mouseDelta.y = 0;
    return delta;
  }

  // Mobile virtual input setups
  setupMobileListeners() {
    // Virtual joypad is created in React overlay, but the touch listener is handled directly
    // to secure lag-free multitouch input tracking.
    window.addEventListener('touchstart', (e) => {
      for (let touch of e.changedTouches) {
        const { clientX: tx, clientY: ty, identifier: id } = touch;

        // Left half of screen is movement joystick
        if (tx < window.innerWidth * 0.45 && !this.joystickActive) {
          this.joystickActive = true;
          this.joystickStart = { x: tx, y: ty };
          this.joystickPos = { x: tx, y: ty };
          this.joystickVector = { x: 0, y: 0 };
          this.joystickTouchId = id;
        } 
        // Right half of screen is camera panning / touch looking
        else if (tx >= window.innerWidth * 0.45 && !this.touchLookActive) {
          this.touchLookActive = true;
          this.touchLookStart = { x: tx, y: ty };
          this.touchLookId = id;
        }
      }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      for (let touch of e.touches) {
        const { clientX: tx, clientY: ty, identifier: id } = touch;

        // Update movement joystick
        if (this.joystickActive && id === this.joystickTouchId) {
          this.joystickPos = { x: tx, y: ty };
          
          // Calculate vector displacement capped at max radius
          const dx = tx - this.joystickStart.x;
          const dy = ty - this.joystickStart.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const maxRadius = 50.0; // joystick max radius in pixels

          if (dist > 0) {
            const angle = Math.atan2(dy, dx);
            const clampDist = Math.min(dist, maxRadius);
            
            // Normalize joystick output -1.0 to 1.0
            this.joystickVector.x = (Math.cos(angle) * clampDist) / maxRadius;
            this.joystickVector.y = (Math.sin(angle) * clampDist) / maxRadius;
          } else {
            this.joystickVector = { x: 0, y: 0 };
          }
        } 
        // Update looking delta
        else if (this.touchLookActive && id === this.touchLookId) {
          const dx = tx - this.touchLookStart.x;
          const dy = ty - this.touchLookStart.y;

          // Apply mobile sensitivity (higher than desktop)
          const sens = this.mouse.sensitivity * 2.2 * (this.isAiming ? this.mouse.adsSensitivityMultiplier : 1.0);
          this.mouseDelta.x += dx * sens;
          this.mouseDelta.y += dy * sens;

          // Reset start position to current for relative differential sliding
          this.touchLookStart = { x: tx, y: ty };
        }
      }
    }, { passive: true });

    const endTouchHandler = (e) => {
      for (let touch of e.changedTouches) {
        const id = touch.identifier;
        if (this.joystickActive && id === this.joystickTouchId) {
          this.joystickActive = false;
          this.joystickVector = { x: 0, y: 0 };
          this.joystickTouchId = null;
        }
        if (this.touchLookActive && id === this.touchLookId) {
          this.touchLookActive = false;
          this.touchLookId = null;
        }
      }
    };

    window.addEventListener('touchend', endTouchHandler, { passive: true });
    window.addEventListener('touchcancel', endTouchHandler, { passive: true });
  }

  // Getter for keyboard state
  isKeyDown(code) {
    if (this.isMobile) {
      // Map mobile virtual keys to joystick vectors
      if (code === 'KeyW') return this.joystickVector.y < -0.2;
      if (code === 'KeyS') return this.joystickVector.y > 0.2;
      if (code === 'KeyA') return this.joystickVector.x < -0.2;
      if (code === 'KeyD') return this.joystickVector.x > 0.2;
      
      // Other actions map to directly checked keys populated via virtual buttons
      return !!this.keys[code];
    }
    
    return !!this.keys[code];
  }

  // Set action manually from virtual mobile buttons
  setVirtualButton(code, state) {
    this.keys[code] = state;
    
    if (state) {
      if (code === 'KeyR' && this.onReload) this.onReload();
      if (code === 'KeyF' && this.onInspect) this.onInspect();
      if (code === 'KeyG' && this.onGrenade) this.onGrenade();
    }
  }
}

export default new InputManager();
