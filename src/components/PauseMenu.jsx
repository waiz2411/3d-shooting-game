import React from 'react';
import { Play, RotateCcw, LogOut, Sliders } from 'lucide-react';
import SoundManager from '../engine/SoundManager';

export default function PauseMenu({ onResume, onRestart, onQuit }) {
  const click = () => {
    SoundManager.playUIClick();
  };

  return (
    <div style={{
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      background: 'rgba(5, 8, 12, 0.75)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 98,
      pointerEvents: 'auto'
    }}>
      <div className="glass-panel" style={{
        width: '320px',
        padding: '30px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        textAlign: 'center'
      }}>
        <h2 className="tactical-header" style={{ margin: '0 0 10px 0', fontSize: '22px' }}>Tactical Pause</h2>

        <button 
          className="menu-btn" 
          onClick={() => { click(); onResume(); }}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
        >
          <Play size={16} fill="currentColor" /> Resume Operations
        </button>

        <button 
          className="menu-btn" 
          onClick={() => { click(); onRestart(); }}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', borderColor: 'rgba(255,255,255,0.15)' }}
        >
          <RotateCcw size={16} /> Restart Deployment
        </button>

        <button 
          className="menu-btn" 
          onClick={() => { click(); onQuit(); }}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', borderColor: 'var(--neon-red)', color: 'var(--neon-red)' }}
        >
          <LogOut size={16} /> Abort Mission
        </button>

        <div style={{ 
          marginTop: '10px', 
          borderTop: '1px solid rgba(255,255,255,0.05)', 
          paddingTop: '16px',
          fontSize: '11px',
          fontFamily: 'var(--font-mono)',
          color: 'var(--text-muted)'
        }}>
          PRESS [ESC] IN-GAME TO PAUSE/UNPAUSE
        </div>
      </div>
    </div>
  );
}
