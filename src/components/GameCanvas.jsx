import React, { useEffect, useRef, useState } from 'react';
import GameEngine from '../engine/GameEngine';
import InputManager from '../engine/InputManager';
import { Target, RefreshCw, Compass, Eye, ShieldAlert } from 'lucide-react';

export default function GameCanvas({ map, mode, difficulty, onStateUpdate }) {
  const containerRef = useRef(null);
  const [isLocked, setIsLocked] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isTabDown, setIsTabDown] = useState(false);

  // Monitor desktop pointer lock state
  useEffect(() => {
    const handleLockChange = () => {
      setIsLocked(document.pointerLockElement === GameEngine.renderer?.domElement);
    };

    document.addEventListener('pointerlockchange', handleLockChange);
    return () => {
      document.removeEventListener('pointerlockchange', handleLockChange);
    };
  }, []);

  // Initialize Game Engine on Mount
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Detect mobile
    const userAgent = navigator.userAgent || navigator.vendor || window.opera;
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const mobileDetected = /android|iphone|ipad|ipod/i.test(userAgent) || (isTouch && window.innerWidth < 1024);
    setIsMobile(mobileDetected);

    // Initial state stream listener
    GameEngine.init(container, (state) => {
      // Pass stats straight up to App
      onStateUpdate(state);
    });

    // Start match
    GameEngine.startMatch(map, mode, difficulty);

    // Keyboard TAB listener for Scoreboard
    const handleKeyDown = (e) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setIsTabDown(true);
      }
    };

    const handleKeyUp = (e) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setIsTabDown(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      GameEngine.clearMatchEntities();
    };
  }, [map, mode, difficulty]);

  // Request pointer lock on click (Desktop only)
  const handleCanvasClick = () => {
    if (!isMobile) {
      InputManager.requestPointerLock();
    }
  };

  // Mobile Virtual Button helpers
  const handleTouchButton = (code, state) => {
    InputManager.setVirtualButton(code, state);
  };

  return (
    <div 
      ref={containerRef} 
      onClick={handleCanvasClick}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        cursor: isLocked || isMobile ? 'none' : 'pointer',
        overflow: 'hidden'
      }}
    >
      {/* ----------------------------------------------------
         DESKTOP CLICK TO LOCK SCREEN
         ---------------------------------------------------- */}
      {!isLocked && !isMobile && GameEngine.match.status === 'playing' && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          background: 'rgba(5, 8, 12, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 80,
          color: '#fff',
          fontFamily: 'var(--font-mono)'
        }}>
          <div className="glass-panel" style={{ padding: '24px 36px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
            <Eye size={24} color="var(--neon-cyan)" />
            <h3 style={{ margin: 0, fontSize: '18px', textTransform: 'uppercase', letterSpacing: '1px' }}>Operative Connection</h3>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>CLICK CANVAS TO SECURE WEAPONS LOCK & DEPLOY</span>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
         MOBILE VIRTUAL CONTROLS DECK OVERLAY
         ---------------------------------------------------- */}
      {isMobile && GameEngine.match.status === 'playing' && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 85
        }}>
          {/* Left Side: Joystick area graphic guide (touch actually handled by InputManager window) */}
          <div className="mobile-touch-joystick" style={{ opacity: InputManager.joystickActive ? 0.8 : 0.45 }}>
            <div className="mobile-joystick-knob" style={{
              transform: InputManager.joystickActive 
                ? `translate(${InputManager.joystickVector.x * 25}px, ${InputManager.joystickVector.y * 25}px)` 
                : 'translate(0, 0)'
            }} />
          </div>

          {/* Right Side: Virtual Action Buttons Deck */}
          
          {/* A. Jump Button (Space mapping) */}
          <div 
            className="mobile-touch-btn"
            onTouchStart={() => handleTouchButton('Space', true)}
            onTouchEnd={() => handleTouchButton('Space', false)}
            style={{
              position: 'absolute',
              bottom: '50px',
              right: '160px',
              width: '60px',
              height: '60px',
              fontSize: '11px',
              fontFamily: 'var(--font-mono)'
            }}
          >
            JUMP
          </div>

          {/* B. Crouch Button (Ctrl mapping) */}
          <div 
            className="mobile-touch-btn"
            onTouchStart={() => handleTouchButton('ControlLeft', true)}
            onTouchEnd={() => handleTouchButton('ControlLeft', false)}
            style={{
              position: 'absolute',
              bottom: '50px',
              right: '240px',
              width: '60px',
              height: '60px',
              fontSize: '11px',
              fontFamily: 'var(--font-mono)'
            }}
          >
            CROUCH
          </div>

          {/* C. Primary Fire Button (L-Click mapping) */}
          <div 
            className="mobile-touch-btn"
            onTouchStart={() => { InputManager.isFiring = true; }}
            onTouchEnd={() => { InputManager.isFiring = false; }}
            style={{
              position: 'absolute',
              bottom: '120px',
              right: '40px',
              width: '80px',
              height: '80px',
              background: 'rgba(255, 51, 85, 0.25)',
              borderColor: 'var(--neon-red)',
              fontSize: '12px',
              fontWeight: 'bold',
              fontFamily: 'var(--font-mono)'
            }}
          >
            FIRE
          </div>

          {/* D. ADS Aim Scope Button (R-Click mapping) */}
          <div 
            className="mobile-touch-btn"
            onTouchStart={() => { InputManager.isAiming = true; }}
            onTouchEnd={() => { InputManager.isAiming = false; }}
            style={{
              position: 'absolute',
              bottom: '220px',
              right: '50px',
              width: '60px',
              height: '60px',
              borderColor: 'var(--neon-cyan)',
              fontSize: '11px',
              fontFamily: 'var(--font-mono)'
            }}
          >
            SCOPE
          </div>

          {/* E. Reload Button (R mapping) */}
          <div 
            className="mobile-touch-btn"
            onTouchStart={() => handleTouchButton('KeyR', true)}
            onTouchEnd={() => handleTouchButton('KeyR', false)}
            style={{
              position: 'absolute',
              bottom: '220px',
              right: '130px',
              width: '50px',
              height: '50px',
              fontSize: '10px',
              fontFamily: 'var(--font-mono)'
            }}
          >
            RELOAD
          </div>

          {/* F. Throw Grenade Button (G mapping) */}
          <div 
            className="mobile-touch-btn"
            onTouchStart={() => handleTouchButton('KeyG', true)}
            onTouchEnd={() => handleTouchButton('KeyG', false)}
            style={{
              position: 'absolute',
              top: '80px',
              right: '40px',
              width: '50px',
              height: '50px',
              borderColor: 'var(--neon-orange)',
              fontSize: '9px',
              fontFamily: 'var(--font-mono)'
            }}
          >
            GRENADE
          </div>

          {/* G. Inspect Weapon Button (F mapping) */}
          <div 
            className="mobile-touch-btn"
            onTouchStart={() => handleTouchButton('KeyF', true)}
            onTouchEnd={() => handleTouchButton('KeyF', false)}
            style={{
              position: 'absolute',
              top: '140px',
              right: '40px',
              width: '45px',
              height: '45px',
              fontSize: '9px',
              fontFamily: 'var(--font-mono)'
            }}
          >
            LOOK
          </div>

          {/* H. Quick Slot Swap Weapon (Q mapping) */}
          <div 
            className="mobile-touch-btn"
            onTouchStart={() => { if (InputManager.onSwitch) InputManager.onSwitch(-1); }}
            style={{
              position: 'absolute',
              bottom: '120px',
              right: '320px',
              width: '55px',
              height: '55px',
              fontSize: '10px',
              fontFamily: 'var(--font-mono)'
            }}
          >
            SWAP
          </div>

          {/* I. Mobile Pause Button */}
          <div 
            className="mobile-touch-btn"
            onTouchStart={onPauseToggle}
            style={{
              position: 'absolute',
              top: '20px',
              right: '40px',
              width: '45px',
              height: '45px',
              borderColor: 'rgba(255,255,255,0.3)',
              fontSize: '10px',
              fontFamily: 'var(--font-mono)'
            }}
          >
            II
          </div>
        </div>
      )}

      {/* Export score tab down to screen layout coordinate */}
      {isTabDown && <div style={{ display: 'none' }} />}
    </div>
  );
}
export { GameCanvas };
export const activeTabState = (state, tabName) => isTabDown; // mock helper
