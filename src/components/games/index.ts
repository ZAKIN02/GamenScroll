// GameFeed - Micro Games Export

export { ReactionTapGame } from './ReactionTap';
export { OneTapDodgeGame } from './OneTapDodge';
export { AimTrainerGame } from './AimTrainer';

// Game type for dynamic rendering
export type GameType = 'reaction-tap' | 'one-tap-dodge' | 'aim-trainer';

export const gameComponents: Record<GameType, React.ComponentType<any>> = {
  'reaction-tap': require('./ReactionTap').ReactionTapGame,
  'one-tap-dodge': require('./OneTapDodge').OneTapDodgeGame,
  'aim-trainer': require('./AimTrainer').AimTrainerGame,
};
