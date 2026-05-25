import React, { useState } from 'react';
import { Play, Settings, ShieldAlert, Award, Sliders, Volume2, User, Gift, Users, Copy, CheckCircle } from 'lucide-react';
import SoundManager from '../engine/SoundManager';
import WeaponManager from '../systems/WeaponManager';

export default function MainMenu({ level, xp, onStartGame }) {
  const [activeTab, setActiveTab] = useState('play'); // play, loadout, settings, stats
  
  // Match configuration states
  const [map, setMap] = useState('desert');
  const [mode, setMode] = useState('tdm');
  const [difficulty, setDifficulty] = useState('medium');

  // Loadout states
  const [primary, setPrimary] = useState('ak47');
  const [secondary, setSecondary] = useState('glock');
  const [grenade, setGrenade] = useState('frag');
  const [skin, setSkin] = useState('classic');
  const [costume, setCostume] = useState('tactical_black');

  // Referral / Rewards System
  const [referrals, setReferrals] = useState(() => parseInt(localStorage.getItem('sf_referrals') || '0', 10));
  const [unlockedRewards, setUnlockedRewards] = useState(() => JSON.parse(localStorage.getItem('sf_unlocked_rewards') || '[]'));

  // Settings states
  const [sensitivity, setSensitivity] = useState(0.002);
  const [volumeMaster, setVolumeMaster] = useState(0.8);
  const [volumeSFX, setVolumeSFX] = useState(1.0);
  const [volumeMusic, setVolumeMusic] = useState(0.6);

  // Weapon details catalog
  const weaponDetails = {
    ak47: { desc: 'High impact automatic assault rifle. Sturdy vertical recoil.', dmg: 80, rate: 65, rec: 70 },
    m4a1: { desc: 'Tactical silenced carbine. Highly accurate with tight recoil control.', dmg: 68, rate: 80, rec: 45 },
    scar: { desc: 'Heavy caliber assault rifle. Pinpoint accuracy over long ranges.', dmg: 88, rate: 55, rec: 60 },
    awp: { desc: 'High powered bolt-action sniper. Lethal chest/headshots. Long chamber delay.', dmg: 100, rate: 10, rec: 95 },
    glock: { desc: 'High capacity tactical sidearm. Low recoil rapid semi-automatic.', dmg: 40, rate: 70, rec: 30 },
    deagle: { desc: 'High caliber hand cannon. Fatal headshots, heavy recoil bounce.', dmg: 90, rate: 30, rec: 85 },
    shotgun: { desc: 'Pump-action close quarter devastator. High buckshot pellet spray.', dmg: 95, rate: 20, rec: 80 },
    vector: { desc: 'Extreme rate-of-fire submachine gun. Deadly in close combat.', dmg: 50, rate: 100, rec: 35 },
    ump45: { desc: 'Reliable tactical SMG. Balanced damage and reload speeds.', dmg: 58, rate: 75, rec: 40 },
    m249: { desc: 'Heavy squad automatic light machine gun. Enormous 100-round drum magazine.', dmg: 72, rate: 85, rec: 85 }
  };

  const handleStart = () => {
    SoundManager.playUIClick();

    // 1. Update weapon manager slot loadouts & skin
    WeaponManager.resetLoadout(primary, secondary, grenade);
    WeaponManager.setSkin(skin);

    // 2. Set sound volumes
    SoundManager.setVolumes(volumeMaster, volumeSFX, volumeMusic);

    // 3. Callback to initialize GameEngine
    onStartGame(map, mode, difficulty);
  };

  const playUIClick = () => {
    SoundManager.playUIClick();
  };

  const handleMockReferral = () => {
    playUIClick();
    const newCount = referrals + 1;
    setReferrals(newCount);
    localStorage.setItem('sf_referrals', newCount.toString());
  };

  const claimReferralReward = (rewardId) => {
    playUIClick();
    if (!unlockedRewards.includes(rewardId)) {
      const updatedRewards = [...unlockedRewards, rewardId];
      setUnlockedRewards(updatedRewards);
      localStorage.setItem('sf_unlocked_rewards', JSON.stringify(updatedRewards));
    }
  };

  return (
    <div className="menu-container">
      <div className="menu-grid" />
      
      {/* ----------------------------------------------------
         MAIN PANEL (LOBBY HUB)
         ---------------------------------------------------- */}
      <div className="glass-panel" style={{
        width: '850px',
        height: '560px',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 10,
        overflow: 'hidden'
      }}>
        
        {/* Lobby Header */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid rgba(0,243,255,0.15)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'rgba(5, 12, 22, 0.4)'
        }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <h1 className="tactical-header" style={{ fontSize: '26px', margin: 0 }}>StrikeForce Web</h1>
            <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>SINGLEPLAYER TACTICAL SHOOTER V1.0.0</span>
          </div>

          {/* Level Badge details */}
          <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
            <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column' }}>
              <span className="hud-label" style={{ fontSize: '10px' }}>Rank Level</span>
              <span className="hud-value" style={{ fontSize: '20px', color: 'var(--neon-cyan)' }}>LVL {level}</span>
            </div>
            <div style={{ width: '100px', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px' }}>
              <div style={{ width: `${(xp / (level * 1000)) * 100}%`, height: '100%', background: 'var(--neon-cyan)', borderRadius: '3px' }} />
            </div>
          </div>
        </div>

        {/* Inner Tab Bar Navigation */}
        <div style={{
          display: 'flex',
          background: 'rgba(0, 0, 0, 0.25)',
          borderBottom: '1px solid rgba(255,255,255,0.05)'
        }}>
          {['play', 'loadout', 'settings', 'careers', 'refer'].map(tab => (
            <button
              key={tab}
              onClick={() => { playUIClick(); setActiveTab(tab); }}
              style={{
                background: activeTab === tab ? 'rgba(0, 243, 255, 0.08)' : 'transparent',
                border: 'none',
                borderBottom: activeTab === tab ? '2px solid var(--neon-cyan)' : '2px solid transparent',
                color: activeTab === tab ? 'var(--neon-cyan)' : 'var(--text-muted)',
                fontFamily: 'var(--font-mono)',
                fontSize: '13px',
                textTransform: 'uppercase',
                padding: '14px 30px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                outline: 'none'
              }}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* ----------------------------------------------------
           TAB PANELS
           ---------------------------------------------------- */}
        <div style={{ flex: 1, padding: '24px', overflowY: 'auto' }}>
          
          {/* TAB 1: PLAY MATCH CONFIG */}
          {activeTab === 'play' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '28px' }}>
              
              {/* Configuration Selectors */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <h3 className="tactical-header" style={{ margin: '0 0 10px 0', fontSize: '16px' }}>Deployment Options</h3>
                
                <div className="config-group">
                  <span className="config-label">Select Arena</span>
                  <select className="config-select" value={map} onChange={(e) => setMap(e.target.value)}>
                    <option value="desert">Map 1 - Dust Desert City</option>
                    <option value="warehouse">Map 2 - Industrial Warehouse</option>
                    <option value="snow">Map 3 - Snow Military Base</option>
                    <option value="urban">Map 4 - Urban City Blocks</option>
                    <option value="training">Map 5 - Training Grounds</option>
                  </select>
                </div>

                <div className="config-group">
                  <span className="config-label">Tactical Game Mode</span>
                  <select className="config-select" value={mode} onChange={(e) => setMode(e.target.value)}>
                    <option value="tdm">Team Deathmatch (TDM)</option>
                    <option value="ffa">Free For All (FFA)</option>
                    <option value="1vs2">1 vs 2 (Tactical)</option>
                    <option value="1vs3">1 vs 3 (Tactical)</option>
                    <option value="1vs4">1 vs 4 (Tactical)</option>
                    <option value="practice">Unlimited Practice Range</option>
                    <option value="survival">Zombies / Bot Survival Mode</option>
                  </select>
                </div>

                <div className="config-group">
                  <span className="config-label">AI Bot Difficulty</span>
                  <select className="config-select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                    <option value="easy">Recruit (Easy)</option>
                    <option value="medium">Regular (Medium)</option>
                    <option value="hard">Hardened (Hard)</option>
                    <option value="nightmare">NIGHTMARE (Elite)</option>
                  </select>
                </div>
              </div>

              {/* Deployment Launch / Info */}
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderLeft: '1px solid rgba(255,255,255,0.05)', paddingLeft: '28px' }}>
                <div>
                  <h4 className="hud-label" style={{ color: 'var(--neon-orange)', fontSize: '13px' }}>Tactical Mission brief</h4>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: '1.6', marginTop: '10px' }}>
                    Deploy as elite special forces into hostile territories. Take covers, coordinate shots, flank enemy sniper posts, and survive bot rushes. Maintain tactical discipline.
                  </p>
                </div>

                <button 
                  className="menu-btn" 
                  onClick={handleStart}
                  style={{
                    width: '100%',
                    padding: '16px',
                    fontSize: '18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    marginTop: '20px'
                  }}
                >
                  <Play size={18} fill="currentColor" /> Deploy Mission
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: LOADOUT CUSTOMIZER */}
          {activeTab === 'loadout' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: '24px' }}>
              
              {/* Selectors */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <h3 className="tactical-header" style={{ margin: '0 0 8px 0', fontSize: '16px' }}>Weapon Inventory</h3>

                <div className="config-group">
                  <span className="config-label">Primary Assault / Sniper</span>
                  <select className="config-select" value={primary} onChange={(e) => setPrimary(e.target.value)}>
                    <option value="ak47">AK-47 Assault Rifle</option>
                    <option value="m4a1">M4A1 Silenced Rifle</option>
                    <option value="scar">SCAR-H Heavy Carbine</option>
                    <option value="awp">AWP Sniper Rifle</option>
                    <option value="shotgun">Pump-Action Shotgun</option>
                    <option value="vector">KRISS Vector SMG</option>
                    <option value="ump45">UMP-45 Tactical SMG</option>
                    <option value="m249">M249 Light Machine Gun</option>
                  </select>
                </div>

                <div className="config-group">
                  <span className="config-label">Secondary Pistol</span>
                  <select className="config-select" value={secondary} onChange={(e) => setSecondary(e.target.value)}>
                    <option value="glock">Glock-18 Pistol</option>
                    <option value="deagle">Desert Eagle Magnum</option>
                  </select>
                </div>

                <div className="config-group">
                  <span className="config-label">Tactical Grenade</span>
                  <select className="config-select" value={grenade} onChange={(e) => setGrenade(e.target.value)}>
                    <option value="frag">HE Frag Grenade</option>
                    <option value="smoke">Smoke Cloud Grenade</option>
                    <option value="flash">Flashbang Blinder</option>
                    <option value="molotov">Molotov Cocktail</option>
                  </select>
                </div>

                <div className="config-group">
                  <span className="config-label">Character Costume</span>
                  <select className="config-select" value={costume} onChange={(e) => setCostume(e.target.value)}>
                    <option value="tactical_black">Tactical Black (Default)</option>
                    <option value="desert_camo">Desert Camo</option>
                    <option value="arctic_ghost">Arctic Ghost</option>
                    <option value="cyberpunk" disabled={!unlockedRewards.includes('cyber_costume')}>
                      Cyberpunk Neon {unlockedRewards.includes('cyber_costume') ? '' : '(Locked - Refer 5 Friends)'}
                    </option>
                  </select>
                </div>

                <div className="config-group">
                  <span className="config-label">Weapon Camo Skin</span>
                  <select className="config-select" value={skin} onChange={(e) => setSkin(e.target.value)}>
                    <option value="classic">Military Classic</option>
                    <option value="gold" disabled={level < 3}>Solid Gold (Unlocks Level 3)</option>
                    <option value="red_camo">Digital Red Camo</option>
                    <option value="carbon">Carbon Fiber Weave</option>
                    <option value="dragon_lore" disabled={!unlockedRewards.includes('dragon_skin')}>
                      Dragon Lore {unlockedRewards.includes('dragon_skin') ? '' : '(Locked - Refer 1 Friend)'}
                    </option>
                  </select>
                </div>
              </div>

              {/* Weapon Stats Meters */}
              <div style={{ borderLeft: '1px solid rgba(255,255,255,0.05)', paddingLeft: '24px' }}>
                <h4 className="hud-label" style={{ color: 'var(--neon-cyan)', fontSize: '13px' }}>Active Weapon analysis</h4>
                <h2 style={{ fontSize: '24px', margin: '4px 0', fontFamily: 'var(--font-mono)' }}>{primary.toUpperCase()}</h2>
                
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '8px 0 20px 0', minHeight: '36px' }}>
                  {weaponDetails[primary]?.desc}
                </p>

                {/* Progress bars */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontFamily: 'var(--font-mono)', marginBottom: '4px' }}>
                      <span>FIRE POWER (DAMAGE)</span>
                      <span>{weaponDetails[primary]?.dmg}%</span>
                    </div>
                    <div style={{ height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px' }}>
                      <div style={{ width: `${weaponDetails[primary]?.dmg}%`, height: '100%', background: 'var(--neon-red)' }} />
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontFamily: 'var(--font-mono)', marginBottom: '4px' }}>
                      <span>CYCLIC FIRE RATE</span>
                      <span>{weaponDetails[primary]?.rate}%</span>
                    </div>
                    <div style={{ height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px' }}>
                      <div style={{ width: `${weaponDetails[primary]?.rate}%`, height: '100%', background: 'var(--neon-green)' }} />
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontFamily: 'var(--font-mono)', marginBottom: '4px' }}>
                      <span>SPRAY / RECOIL FORCE</span>
                      <span>{weaponDetails[primary]?.rec}%</span>
                    </div>
                    <div style={{ height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px' }}>
                      <div style={{ width: `${weaponDetails[primary]?.rec}%`, height: '100%', background: 'var(--neon-orange)' }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SETTINGS SLIDERS */}
          {activeTab === 'settings' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '28px' }}>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <h3 className="tactical-header" style={{ margin: 0, fontSize: '16px' }}>Engine Configurations</h3>

                <div className="config-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontFamily: 'var(--font-mono)' }}>
                    <span>MOUSE LOOK SENSITIVITY</span>
                    <span>{Math.round(sensitivity * 10000)} DPI</span>
                  </div>
                  <input 
                    type="range" 
                    min="0.0005" 
                    max="0.005" 
                    step="0.0001" 
                    className="tactical-slider" 
                    value={sensitivity}
                    onChange={(e) => setSensitivity(parseFloat(e.target.value))}
                  />
                </div>

                <div className="config-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontFamily: 'var(--font-mono)' }}>
                    <span>MASTER VOLUMES</span>
                    <span>{Math.round(volumeMaster * 100)}%</span>
                  </div>
                  <input 
                    type="range" 
                    min="0" 
                    max="1" 
                    step="0.05" 
                    className="tactical-slider" 
                    value={volumeMaster}
                    onChange={(e) => setVolumeMaster(parseFloat(e.target.value))}
                  />
                </div>

                <div className="config-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontFamily: 'var(--font-mono)' }}>
                    <span>SFX WEAPONS/STEPS</span>
                    <span>{Math.round(volumeSFX * 100)}%</span>
                  </div>
                  <input 
                    type="range" 
                    min="0" 
                    max="1" 
                    step="0.05" 
                    className="tactical-slider" 
                    value={volumeSFX}
                    onChange={(e) => setVolumeSFX(parseFloat(e.target.value))}
                  />
                </div>
              </div>

              {/* Keyboard bindings display */}
              <div style={{ borderLeft: '1px solid rgba(255,255,255,0.05)', paddingLeft: '28px', fontFamily: 'var(--font-mono)', fontSize: '13px' }}>
                <h4 className="hud-label" style={{ color: 'var(--neon-orange)', fontSize: '13px', marginBottom: '14px' }}>TACTICAL KEYBINDING DECK</h4>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Movements WASD</span>
                    <span style={{ color: 'var(--neon-cyan)' }}>[W][A][S][D]</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Sprint / Lean</span>
                    <span style={{ color: 'var(--neon-cyan)' }}>[SHIFT] / [Q][E]</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Crouch / Slide</span>
                    <span style={{ color: 'var(--neon-cyan)' }}>[CTRL] / [C]</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Trigger / ADS Scope</span>
                    <span style={{ color: 'var(--neon-cyan)' }}>[L-CLICK] / [R-CLICK]</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Reload / Inspect</span>
                    <span style={{ color: 'var(--neon-cyan)' }}>[R] / [F]</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Switch Slots</span>
                    <span style={{ color: 'var(--neon-cyan)' }}>[1][2] or [Q]</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Tactical Grenade</span>
                    <span style={{ color: 'var(--neon-cyan)' }}>[G]</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CAREERS PROGRESSION */}
          {activeTab === 'careers' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <h3 className="tactical-header" style={{ margin: 0, fontSize: '16px' }}>Rank & Achievements Achievements</h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginTop: '10px' }}>
                
                {/* Badge 1 */}
                <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', textAlign: 'center' }}>
                  <Award size={36} color="var(--neon-cyan)" />
                  <span style={{ fontWeight: 'bold', fontSize: '14px' }}>First Strike</span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Synthesize 100 kills online.</span>
                  <span style={{ fontSize: '10px', color: 'var(--neon-green)', fontFamily: 'var(--font-mono)' }}>COMPLETE</span>
                </div>

                {/* Badge 2 */}
                <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', textAlign: 'center' }}>
                  <Volume2 size={36} color="var(--neon-orange)" />
                  <span style={{ fontWeight: 'bold', fontSize: '14px' }}>Golden Gun</span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Reach Level 3 to unlock Solid Gold Weapon skin.</span>
                  <span style={{ fontSize: '10px', color: level >= 3 ? 'var(--neon-green)' : 'var(--neon-red)', fontFamily: 'var(--font-mono)' }}>
                    {level >= 3 ? 'UNLOCKED' : 'LOCKED'}
                  </span>
                </div>

                {/* Badge 3 */}
                <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', textAlign: 'center' }}>
                  <User size={36} color="var(--text-muted)" />
                  <span style={{ fontWeight: 'bold', fontSize: '14px' }}>Elite Operative</span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Complete a nightmare difficulty bots match.</span>
                  <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.2)', fontFamily: 'var(--font-mono)' }}>INCOMPLETE</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: REFER & EARN */}
          {activeTab === 'refer' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div style={{ textAlign: 'center', marginBottom: '10px' }}>
                <Gift size={48} color="var(--neon-cyan)" style={{ margin: '0 auto 16px auto', filter: 'drop-shadow(0 0 10px rgba(0,243,255,0.5))' }} />
                <h3 className="tactical-header" style={{ margin: '0 0 8px 0', fontSize: '24px' }}>Refer Friends, Unlock Premium Gear</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '14px', maxWidth: '600px', margin: '0 auto' }}>
                  Share your unique referral link. When your friends play 5 matches, you both earn exclusive cosmetic rewards that can't be unlocked any other way!
                </p>
              </div>

              <div className="glass-panel" style={{ padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span className="hud-label" style={{ fontSize: '12px' }}>Your Unique Referral Link</span>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <code style={{ background: 'rgba(0,0,0,0.5)', padding: '10px 16px', borderRadius: '4px', fontSize: '16px', color: 'var(--neon-green)', border: '1px solid rgba(57, 255, 20, 0.2)' }}>
                      strikeforce.web/ref/user{level * 99 || 123}
                    </code>
                    <button className="menu-btn" style={{ padding: '10px 16px', display: 'flex', gap: '8px', alignItems: 'center' }} onClick={() => { playUIClick(); alert('Link copied to clipboard!'); }}>
                      <Copy size={16} /> Copy
                    </button>
                  </div>
                </div>
                
                {/* Mock Action for testing */}
                <button 
                  onClick={handleMockReferral}
                  style={{ background: 'transparent', border: '1px dashed var(--border-glass)', color: 'var(--text-muted)', padding: '8px 16px', cursor: 'pointer', borderRadius: '4px', fontSize: '12px' }}
                >
                  [Dev] Simulate Referral
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                
                {/* Reward Tier 1 */}
                <div className="glass-panel" style={{ padding: '20px', position: 'relative', border: unlockedRewards.includes('dragon_skin') ? '1px solid var(--neon-cyan)' : '' }}>
                  {unlockedRewards.includes('dragon_skin') && <CheckCircle size={24} color="var(--neon-cyan)" style={{ position: 'absolute', top: 10, right: 10 }} />}
                  <h4 style={{ margin: '0 0 10px 0', fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}><Users size={18} /> 1 Referral</h4>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '16px' }}>Unlock the legendary "Dragon Lore" weapon skin for all your rifles.</p>
                  
                  <div style={{ background: 'rgba(255,255,255,0.05)', height: '6px', borderRadius: '3px', marginBottom: '12px' }}>
                    <div style={{ width: `${Math.min((referrals / 1) * 100, 100)}%`, height: '100%', background: 'var(--neon-cyan)', borderRadius: '3px', transition: 'width 0.3s' }} />
                  </div>
                  
                  <button 
                    className="menu-btn" 
                    disabled={referrals < 1 || unlockedRewards.includes('dragon_skin')}
                    onClick={() => claimReferralReward('dragon_skin')}
                    style={{ width: '100%', padding: '10px', fontSize: '13px', opacity: (referrals < 1 || unlockedRewards.includes('dragon_skin')) ? 0.5 : 1 }}
                  >
                    {unlockedRewards.includes('dragon_skin') ? 'CLAIMED' : 'CLAIM DRAGON LORE'}
                  </button>
                </div>

                {/* Reward Tier 2 */}
                <div className="glass-panel" style={{ padding: '20px', position: 'relative', border: unlockedRewards.includes('cyber_costume') ? '1px solid var(--neon-cyan)' : '' }}>
                  {unlockedRewards.includes('cyber_costume') && <CheckCircle size={24} color="var(--neon-cyan)" style={{ position: 'absolute', top: 10, right: 10 }} />}
                  <h4 style={{ margin: '0 0 10px 0', fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}><Users size={18} /> 5 Referrals</h4>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '16px' }}>Unlock the exclusive "Cyberpunk Neon" character costume.</p>
                  
                  <div style={{ background: 'rgba(255,255,255,0.05)', height: '6px', borderRadius: '3px', marginBottom: '12px' }}>
                    <div style={{ width: `${Math.min((referrals / 5) * 100, 100)}%`, height: '100%', background: 'var(--neon-cyan)', borderRadius: '3px', transition: 'width 0.3s' }} />
                  </div>
                  
                  <button 
                    className="menu-btn" 
                    disabled={referrals < 5 || unlockedRewards.includes('cyber_costume')}
                    onClick={() => claimReferralReward('cyber_costume')}
                    style={{ width: '100%', padding: '10px', fontSize: '13px', opacity: (referrals < 5 || unlockedRewards.includes('cyber_costume')) ? 0.5 : 1 }}
                  >
                    {unlockedRewards.includes('cyber_costume') ? 'CLAIMED' : 'CLAIM CYBERPUNK SUIT'}
                  </button>
                </div>

              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
