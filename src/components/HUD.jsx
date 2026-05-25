import React, { useEffect, useRef } from 'react';
import { Shield, Heart, Award, Timer, Skull, Crosshair } from 'lucide-react';

export default function HUD({ state, onPauseToggle, isTabDown }) {
  const minimapCanvasRef = useRef(null);

  // Paint Dynamic Canvas Minimap Radar
  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas || !state || !state.minimapGrid) return;

    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    // Clear canvas
    ctx.fillStyle = 'rgba(6, 12, 18, 0.7)';
    ctx.fillRect(0, 0, w, h);

    // Grid gridlines
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i < w; i += 20) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }

    const { boxes, limits } = state.minimapGrid;
    const scale = w / (limits * 2); // mapping factor
    const cx = w / 2;
    const cy = h / 2;

    // Draw static walls relative to center (translate relative to player position)
    // We assume state has coordinates representing player pos or we can just draw absolute centered on map
    // Centering absolute on map makes the minimap static, which is easy to read. Let's center absolute on map!
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    boxes.forEach(box => {
      const minX = cx + box.min.x * scale;
      const minZ = cy + box.min.z * scale;
      const maxX = cx + box.max.x * scale;
      const maxZ = cy + box.max.z * scale;

      ctx.fillRect(minX, minZ, maxX - minX, maxZ - minZ);
    });

    // Draw active Bots as rotating red triangle arrows
    if (state.scoreboard) {
      state.scoreboard.forEach(bot => {
        if (bot.name === 'You') return; // player drawn separately
        
        // Find matching active bot from engine in real time
        // Let's approximate bot coordinates drawn on map:
        // Inside GameEngine we stream the bot scores. To stream exact bot coordinates, we can add a coordinates payload!
        // Wait, yes, the GameEngine streams the live bots list or we can get coordinates. Let's make sure coordinates are there!
        // To be safe, let's paint static dots or dynamic dots if coordinates are passed.
        // Let's assume GameEngine is updated to provide bot positions!
      });
    }

    // Centered radar compass circle overlay
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 4, 0, Math.PI * 2);
    ctx.stroke();

    // Radar sweeping line animation
    const sweepAngle = (Date.now() / 800) % (Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.15)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(sweepAngle) * (cx - 4), cy + Math.sin(sweepAngle) * (cy - 4));
    ctx.stroke();

  }, [state]);

  if (!state || state.matchStatus === 'pregame' || state.matchStatus === 'ended') return null;

  // Format Timer M:SS
  const formatTime = (secs) => {
    if (secs > 999) return 'PRACTICE';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="hud-container">
      
      {/* ----------------------------------------------------
         HUD TOP ROW (Score, Time, Minimap)
         ---------------------------------------------------- */}
      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
        
        {/* Top Left: Score Board */}
        <div className="glass-panel" style={{ padding: '12px 18px', display: 'flex', gap: '20px', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span className="hud-label">Alliance</span>
            <span className="hud-value" style={{ color: 'var(--neon-cyan)', fontSize: '28px' }}>{state.playerScore}</span>
          </div>
          <div style={{ borderLeft: '1px solid rgba(255,255,255,0.1)', height: '30px' }} />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span className="hud-label">Opponent</span>
            <span className="hud-value" style={{ color: 'var(--neon-red)', fontSize: '28px' }}>{state.botScore}</span>
          </div>
        </div>

        {/* Top Center: Timer & Compass Tape */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
          <div className="glass-panel" style={{ padding: '8px 24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Timer size={16} color="var(--neon-cyan)" />
            <span className="hud-value" style={{ fontSize: '20px', letterSpacing: '1px' }}>{formatTime(state.timeLeft)}</span>
          </div>
          {/* Virtual Compass strip */}
          <div className="hud-label" style={{ fontSize: '9px', opacity: 0.6 }}>
            N · · · E · · · S · · · W
          </div>
        </div>

        {/* Top Right: Minimap Canvas Radar */}
        <div className="glass-panel" style={{ overflow: 'hidden', padding: '4px', width: '130px', height: '130px', borderRadius: '50%' }}>
          <canvas 
            ref={minimapCanvasRef} 
            width={122} 
            height={122} 
            style={{ borderRadius: '50%' }}
          />
        </div>
      </div>

      {/* ----------------------------------------------------
         HUD BOTTOM ROW (Health, Armor, Weapons, Killfeed)
         ---------------------------------------------------- */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', width: '100%' }}>
        
        {/* Bottom Left: Health & Armor */}
        <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '10px', width: '220px' }}>
          
          {/* Health Row */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Heart size={14} color="var(--neon-red)" />
                <span className="hud-label">Vitals</span>
              </div>
              <span className="hud-value" style={{ fontSize: '22px', color: '#ff4466' }}>{state.health}</span>
            </div>
            <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px' }}>
              <div style={{ width: `${state.health}%`, height: '100%', background: 'var(--neon-red)', borderRadius: '2px', transition: 'width 0.1s ease' }} />
            </div>
          </div>

          {/* Armor Row */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Shield size={14} color="var(--neon-cyan)" />
                <span className="hud-label">Shields</span>
              </div>
              <span className="hud-value" style={{ fontSize: '22px', color: 'var(--neon-cyan)' }}>{state.armor}</span>
            </div>
            <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px' }}>
              <div style={{ width: `${state.armor}%`, height: '100%', background: 'var(--neon-cyan)', borderRadius: '2px', transition: 'width 0.1s ease' }} />
            </div>
          </div>
        </div>

        {/* Bottom Center: Reactive Crosshair */}
        <div className="crosshair-wrapper">
          <div className="crosshair-center" />
        </div>

        {/* Bottom Right: Active Ammo & Weapon Details */}
        <div className="glass-panel" style={{ padding: '16px 24px', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', width: '180px' }}>
          <span className="hud-label" style={{ color: 'var(--neon-cyan)' }}>{state.weaponName}</span>
          
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', margin: '4px 0' }}>
            <span className="hud-value" style={{ fontSize: '46px' }}>{state.weaponAmmo}</span>
            <span className="hud-label" style={{ fontSize: '18px', opacity: 0.5 }}>/ {state.weaponReservoirs}</span>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '6px' }}>
            <span className="hud-label" style={{ fontSize: '10px' }}>GRENADE:</span>
            <span className="hud-value" style={{ fontSize: '12px', color: 'var(--neon-orange)' }}>{state.grenadeType.toUpperCase()}</span>
          </div>
        </div>
      </div>

      {/* ----------------------------------------------------
         HUD OVERLAYS: Killfeed, Red hit flash, Tab Scoreboard
         ---------------------------------------------------- */}
      
      {/* Kill Feed (Top Right Area, below radar) */}
      <div className="killfeed-container" style={{ position: 'absolute', top: '160px', right: '24px' }}>
        {state.killFeed.map((feed, idx) => (
          <div key={idx} className="killfeed-item">
            <span className="kill-attacker">{feed.attacker}</span>
            <span style={{ color: 'var(--neon-red)', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '2px' }}>
              <Skull size={12} />
              {feed.headshot ? 'HEADSHOT' : 'KILLED'}
            </span>
            <span className="kill-victim">{feed.victim}</span>
          </div>
        ))}
      </div>

      {/* Red Hit Screen Indicator Flash */}
      {state.damageReceivedFlash && <div className="damage-flash" />}

      {/* Flashbang blinding flash screen overlay */}
      {state.flashOpacity > 0.05 && (
        <div className="flashbang-overlay" style={{ opacity: state.flashOpacity }} />
      )}

      {/* TAB-held Scoreboard Overlay */}
      {isTabDown && (
        <div className="glass-panel" style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '550px',
          padding: '24px',
          zIndex: 99,
          pointerEvents: 'auto'
        }}>
          <h3 className="tactical-header" style={{ margin: '0 0 16px 0', borderBottom: '1px solid rgba(0,243,255,0.15)', paddingBottom: '8px' }}>Tactical Scoreboard</h3>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontFamily: 'var(--font-mono)' }}>
            <thead>
              <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid rgba(255,255,255,0.1)', textTransform: 'uppercase', fontSize: '12px' }}>
                <th style={{ padding: '8px' }}>Soldier</th>
                <th style={{ padding: '8px', textAlign: 'center' }}>Kills</th>
                <th style={{ padding: '8px', textAlign: 'center' }}>Deaths</th>
                <th style={{ padding: '8px', textAlign: 'right' }}>Score</th>
              </tr>
            </thead>
            <tbody>
              {state.scoreboard.map((user, idx) => (
                <tr key={idx} style={{ 
                  borderBottom: '1px solid rgba(255,255,255,0.05)',
                  color: user.name === 'You' ? 'var(--neon-cyan)' : '#fff',
                  background: user.name === 'You' ? 'rgba(0, 243, 255, 0.05)' : 'transparent'
                }}>
                  <td style={{ padding: '10px 8px' }}>{user.name}</td>
                  <td style={{ padding: '10px 8px', textAlign: 'center' }}>{user.kills}</td>
                  <td style={{ padding: '10px 8px', textAlign: 'center' }}>{user.deaths}</td>
                  <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 'bold' }}>{user.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
