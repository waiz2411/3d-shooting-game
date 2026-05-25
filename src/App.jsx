import React, { useState, useEffect } from 'react';
import MainMenu from './components/MainMenu';
import HUD from './components/HUD';
import PauseMenu from './components/PauseMenu';
import Scoreboard from './components/Scoreboard';
import GameCanvas from './components/GameCanvas';
import GameEngine from './engine/GameEngine';
import SoundManager from './engine/SoundManager';

export default function App() {
  const [view, setView] = useState('menu'); // 'menu', 'playing', 'ended'
  const [isPaused, setIsPaused] = useState(false);
  const [isTabDown, setIsTabDown] = useState(false);

  // Persistent Career progression system
  const [level, setLevel] = useState(() => {
    return parseInt(localStorage.getItem('sf_player_level') || '1', 10);
  });
  const [xp, setXp] = useState(() => {
    return parseInt(localStorage.getItem('sf_player_xp') || '0', 10);
  });

  // Current deployment configs
  const [map, setMap] = useState('desert');
  const [mode, setMode] = useState('tdm');
  const [difficulty, setDifficulty] = useState('medium');

  // Real-time engine streamed state
  const [hudState, setHudState] = useState(null);

  // Listen to Escape key for pause toggling (only when playing)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code === 'Escape' && view === 'playing') {
        e.preventDefault();
        togglePause();
      }
      if (e.code === 'Tab') {
        setIsTabDown(true);
      }
    };

    const handleKeyUp = (e) => {
      if (e.code === 'Tab') {
        setIsTabDown(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [view, isPaused]);

  // Handle pointer lock loss pausing game
  useEffect(() => {
    const handleLockLoss = () => {
      // If we lose lock while in playing mode, trigger React pause overlay
      if (
        document.pointerLockElement === null && 
        view === 'playing' && 
        !isPaused &&
        !/android|iphone|ipad|ipod/i.test(navigator.userAgent) // ignore mobile touch
      ) {
        setIsPaused(true);
        GameEngine.pauseMatch(true);
      }
    };

    document.addEventListener('pointerlockchange', handleLockLoss);
    return () => {
      document.removeEventListener('pointerlockchange', handleLockLoss);
    };
  }, [view, isPaused]);

  const togglePause = () => {
    SoundManager.playUIClick();
    const nextPause = !isPaused;
    setIsPaused(nextPause);
    GameEngine.pauseMatch(nextPause);
  };

  const handleStartGame = (selectedMap, selectedMode, selectedDifficulty) => {
    setMap(selectedMap);
    setMode(selectedMode);
    setDifficulty(selectedDifficulty);
    
    setIsPaused(false);
    setView('playing');
    setHudState(null);
  };

  // State update callback from WebGL engine tick
  const handleEngineStateUpdate = (engineState) => {
    setHudState(engineState);

    // Watch for match end
    if (engineState.matchStatus === 'ended' && view !== 'ended') {
      setView('ended');
      setIsPaused(false);
      processMatchRewards(engineState.kills);
    }
  };

  // Career XP Progression Calculator
  const processMatchRewards = (killsCount) => {
    const xpReward = killsCount * 125; // 125 XP per kill
    let nextXp = xp + xpReward;
    let nextLvl = level;
    let xpNeeded = nextLvl * 1000;

    // Level up thresholds
    while (nextXp >= xpNeeded) {
      nextXp -= xpNeeded;
      nextLvl++;
      xpNeeded = nextLvl * 1000;
      
      // Level promotion bell ding!
      setTimeout(() => {
        SoundManager.playBellDing();
      }, 600);
    }

    setLevel(nextLvl);
    setXp(nextXp);

    localStorage.setItem('sf_player_level', nextLvl.toString());
    localStorage.setItem('sf_player_xp', nextXp.toString());
  };

  const handleRestartMatch = () => {
    setView('playing');
    setIsPaused(false);
    setHudState(null);
    
    // Quick re-trigger match engine
    setTimeout(() => {
      GameEngine.startMatch(map, mode, difficulty);
    }, 150);
  };

  const handleQuitToMenu = () => {
    setView('menu');
    setIsPaused(false);
    setHudState(null);
    GameEngine.clearMatchEntities();
  };

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      
      {/* 1. Cyber scanline aesthetic visual layer overlay */}
      <div className="scanlines" />

      {/* 2. Primary Lobby MainMenu */}
      {view === 'menu' && (
        <MainMenu 
          level={level} 
          xp={xp} 
          onStartGame={handleStartGame} 
        />
      )}

      {/* 3. High Performance 3D WebGL Canvas Layer */}
      {view === 'playing' && (
        <GameCanvas 
          map={map} 
          mode={mode} 
          difficulty={difficulty} 
          onStateUpdate={handleEngineStateUpdate} 
          onPauseToggle={togglePause}
        />
      )}

      {/* 4. Active tactical glassmorphic HUD */}
      {view === 'playing' && hudState && (
        <HUD 
          state={hudState} 
          onPauseToggle={togglePause} 
          isTabDown={isTabDown}
        />
      )}

      {/* 5. In-Game Operational Pause Menu */}
      {view === 'playing' && isPaused && (
        <PauseMenu 
          onResume={togglePause} 
          onRestart={handleRestartMatch} 
          onQuit={handleQuitToMenu} 
        />
      )}

      {/* 6. Match Completion Scoreboard */}
      {view === 'ended' && hudState && (
        <Scoreboard 
          state={{
            ...hudState,
            level
          }} 
          onRestart={handleRestartMatch} 
          onQuit={handleQuitToMenu} 
        />
      )}
    </div>
  );
}
