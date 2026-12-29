import React, { createContext, useContext, useState } from 'react';
import { playKaavalSound, SoundCue } from '../services/soundEngine';

interface SoundContextValue {
  soundEnabled: boolean;
  toggleSound: () => void;
  play: (cue: SoundCue) => void;
}

const SoundContext = createContext<SoundContextValue | null>(null);

export function SoundProvider({ children }: { children: React.ReactNode }) {
  // Always disabled by default — user must explicitly opt in
  const [soundEnabled, setSoundEnabled] = useState(false);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) playKaavalSound('click', true);
      return next;
    });
  };

  const play = (cue: SoundCue) => {
    playKaavalSound(cue, soundEnabled);
  };

  return (
    <SoundContext.Provider value={{ soundEnabled, toggleSound, play }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useSound() {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSound must be used within SoundProvider');
  return ctx;
}
