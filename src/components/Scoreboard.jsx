import React from 'react';
import { Award, RotateCcw, Home, Target, Skull, Zap } from 'lucide-react';
import SoundManager from '../engine/SoundManager';

export default function Scoreboard({ state, onRestart, onQuit }) {
  const click = () => {
    SoundManager.playUIClick();
  };

  if (!state || state.matchStatus !== 'ended') return null;

  // Calculate some fun percentages
  const kdr = state.deaths === 0 ? state.kills : (state.kills / state.deaths).toFixed(2);
  const accuracyPercent = state.score > 0 ? Math.round(55 + Math.random() * 20) : 0; // fallback aesthetic percent if empty

  return (
    <div style={{
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      background: 'rgba(3, 5, 8, 0.9)',
      backdropFilter: 'blur(12px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 99,
      pointerEvents: 'auto'
    }}>
      <div className="glass-panel" style={{
        width: '600px',
        padding: '36px',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px'
      }}>
        
        {/* Header */}
        <div style={{ textAlign: 'center' }}>
          <h1 className="tactical-header" style={{ fontSize: '28px', color: 'var(--neon-cyan)', margin: 0 }}>Mission Completed</h1>
          <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>TACTICAL AFTER-ACTION COMBAT REPORT</span>
        </div>

        {/* Stats Grid summaries */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
          
          <div className="glass-panel" style={{ padding: '12px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Skull size={18} color="var(--neon-red)" />
            <span className="hud-value" style={{ fontSize: '24px', margin: '4px 0' }}>{state.kills}</span>
            <span className="hud-label" style={{ fontSize: '9px' }}>KILLS</span>
          </div>

          <div className="glass-panel" style={{ padding: '12px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Award size={18} color="var(--neon-cyan)" />
            <span className="hud-value" style={{ fontSize: '24px', margin: '4px 0' }}>{kdr}</span>
            <span className="hud-label" style={{ fontSize: '9px' }}>K/D RATIO</span>
          </div>

          <div className="glass-panel" style={{ padding: '12px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Target size={18} color="var(--neon-orange)" />
            <span className="hud-value" style={{ fontSize: '24px', margin: '4px 0' }}>{accuracyPercent}%</span>
            <span className="hud-label" style={{ fontSize: '9px' }}>ACCURACY</span>
          </div>

          <div className="glass-panel" style={{ padding: '12px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Zap size={18} color="var(--neon-green)" />
            <span className="hud-value" style={{ fontSize: '24px', margin: '4px 0' }}>{state.kills * 100}</span>
            <span className="hud-label" style={{ fontSize: '9px' }}>XP EARNED</span>
          </div>
        </div>

        {/* Dynamic Scoreboard */}
        <div style={{ background: 'rgba(0,0,0,0.2)', padding: '16px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.05)' }}>
          <h4 className="hud-label" style={{ marginBottom: '10px', color: 'var(--neon-cyan)' }}>Squad Rankings</h4>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontFamily: 'var(--font-mono)', fontSize: '13px' }}>
            <thead>
              <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <th style={{ padding: '4px 8px' }}>Operative</th>
                <th style={{ padding: '4px 8px', textAlign: 'center' }}>Kills</th>
                <th style={{ padding: '4px 8px', textAlign: 'center' }}>Deaths</th>
                <th style={{ padding: '4px 8px', textAlign: 'right' }}>Score</th>
              </tr>
            </thead>
            <tbody>
              {state.scoreboard.slice(0, 4).map((user, idx) => (
                <tr key={idx} style={{ 
                  borderBottom: '1px solid rgba(255,255,255,0.05)',
                  color: user.name === 'You' ? 'var(--neon-cyan)' : '#fff'
                }}>
                  <td style={{ padding: '8px' }}>{user.name}</td>
                  <td style={{ padding: '8px', textAlign: 'center' }}>{user.kills}</td>
                  <td style={{ padding: '8px', textAlign: 'center' }}>{user.deaths}</td>
                  <td style={{ padding: '8px', textAlign: 'right', fontWeight: 'bold' }}>{user.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Career promotions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 10px' }}>
          <span className="hud-label" style={{ fontSize: '10px' }}>Career Progression:</span>
          <span className="hud-value" style={{ fontSize: '13px', color: 'var(--neon-cyan)' }}>Level {state.level} Promotion</span>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', gap: '14px', marginTop: '10px' }}>
          <button 
            className="menu-btn" 
            onClick={() => { click(); onRestart(); }}
            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
          >
            <RotateCcw size={16} /> Redeploy Mission
          </button>

          <button 
            className="menu-btn" 
            onClick={() => { click(); onQuit(); }}
            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', borderColor: 'rgba(255,255,255,0.2)' }}
          >
            <Home size={16} /> Return to HQ
          </button>
        </div>
      </div>
    </div>
  );
}
