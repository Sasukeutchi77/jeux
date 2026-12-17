/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import type { GameId } from './types/games';
import { HubLobby } from './components/HubLobby';
import { OfflineIndicator } from './components/PWAInstallButton';
import { CheckersGame } from './games/CheckersGame';
import { UnoGame } from './games/UnoGame';
import { ChessGame } from './games/ChessGame';
import { Connect4Game } from './games/Connect4Game';
import { OthelloGame } from './games/OthelloGame';
import { BattleshipGame } from './games/BattleshipGame';
import { DominoGame } from './games/DominoGame';
import { YamsGame } from './games/YamsGame';
import { Game2048 } from './games/Game2048';
import { MinesweeperGame } from './games/MinesweeperGame';
import { MemoryGame } from './games/MemoryGame';
import { SnakeGame } from './games/SnakeGame';
import { LudoGame } from './games/LudoGame';
import { AwaleGame } from './games/AwaleGame';
import { MotusGame } from './games/MotusGame';
import { BreakoutGame } from './games/BreakoutGame';
import { TicTacToeGame } from './games/TicTacToeGame';
import { GomokuGame } from './games/GomokuGame';
import { DotsBoxesGame } from './games/DotsBoxesGame';
import { NimGame } from './games/NimGame';
import { ChompGame } from './games/ChompGame';
import { BlackjackGame } from './games/BlackjackGame';
import { SolitaireGame } from './games/SolitaireGame';
import { WarCardGame } from './games/WarCardGame';
import { RpsGame } from './games/RpsGame';
import { Dice421Game } from './games/Dice421Game';
import { SudokuGame } from './games/SudokuGame';
import { MastermindGame } from './games/MastermindGame';
import { FifteenGame } from './games/FifteenGame';
import { SimonGame } from './games/SimonGame';
import { HangmanGame } from './games/HangmanGame';
import { TetrisGame } from './games/TetrisGame';
import { PongGame } from './games/PongGame';
import { FlappyGame } from './games/FlappyGame';
import { WhackAMoleGame } from './games/WhackAMoleGame';
import { SpaceShooterGame } from './games/SpaceShooterGame';
import { QuoridorGame } from './games/QuoridorGame';
import { BackgammonGame } from './games/BackgammonGame';
import { HexGame } from './games/HexGame';
import { PokerGame } from './games/PokerGame';
import { HeartsGame } from './games/HeartsGame';
import { BluffGame } from './games/BluffGame';
import { PetitBacGame } from './games/PetitBacGame';
import { QuizGame } from './games/QuizGame';
import { BilliardsGame } from './games/BilliardsGame';
import { AirHockeyGame } from './games/AirHockeyGame';
import { CoupleTruthGame } from './games/CoupleTruthGame';
import { CoupleSyncGame } from './games/CoupleSyncGame';
import { CoupleWhoGame } from './games/CoupleWhoGame';
import { LoveTrailGame } from './games/LoveTrailGame';

export default function App() {
  const [activeGame, setActiveGame] = useState<GameId | null>(null);

  const backToHub = () => setActiveGame(null);

  const renderScreen = () => {
    if (!activeGame) {
      return <HubLobby onSelectGame={setActiveGame} />;
    }

    switch (activeGame) {
      case 'checkers':
        return <CheckersGame onBackToHub={backToHub} />;
      case 'uno':
        return <UnoGame onBackToHub={backToHub} />;
      case 'chess':
        return <ChessGame onBackToHub={backToHub} />;
      case 'connect4':
        return <Connect4Game onBackToHub={backToHub} />;
      case 'othello':
        return <OthelloGame onBackToHub={backToHub} />;
      case 'battleship':
        return <BattleshipGame onBackToHub={backToHub} />;
      case 'domino':
        return <DominoGame onBackToHub={backToHub} />;
      case 'yams':
        return <YamsGame onBackToHub={backToHub} />;
      case '2048':
        return <Game2048 onBackToHub={backToHub} />;
      case 'minesweeper':
        return <MinesweeperGame onBackToHub={backToHub} />;
      case 'memory':
        return <MemoryGame onBackToHub={backToHub} />;
      case 'snake':
        return <SnakeGame onBackToHub={backToHub} />;
      case 'ludo':
        return <LudoGame onBackToHub={backToHub} />;
      case 'awale':
        return <AwaleGame onBackToHub={backToHub} />;
      case 'motus':
        return <MotusGame onBackToHub={backToHub} />;
      case 'breakout':
        return <BreakoutGame onBackToHub={backToHub} />;
      case 'tictactoe':
        return <TicTacToeGame onBackToHub={backToHub} />;
      case 'gomoku':
        return <GomokuGame onBackToHub={backToHub} />;
      case 'dotsboxes':
        return <DotsBoxesGame onBackToHub={backToHub} />;
      case 'nim':
        return <NimGame onBackToHub={backToHub} />;
      case 'chomp':
        return <ChompGame onBackToHub={backToHub} />;
      case 'blackjack':
        return <BlackjackGame onBackToHub={backToHub} />;
      case 'solitaire':
        return <SolitaireGame onBackToHub={backToHub} />;
      case 'warcard':
        return <WarCardGame onBackToHub={backToHub} />;
      case 'rps':
        return <RpsGame onBackToHub={backToHub} />;
      case 'dice421':
        return <Dice421Game onBackToHub={backToHub} />;
      case 'sudoku':
        return <SudokuGame onBackToHub={backToHub} />;
      case 'mastermind':
        return <MastermindGame onBackToHub={backToHub} />;
      case 'fifteen':
        return <FifteenGame onBackToHub={backToHub} />;
      case 'simon':
        return <SimonGame onBackToHub={backToHub} />;
      case 'hangman':
        return <HangmanGame onBackToHub={backToHub} />;
      case 'tetris':
        return <TetrisGame onBackToHub={backToHub} />;
      case 'pong':
        return <PongGame onBackToHub={backToHub} />;
      case 'flappy':
        return <FlappyGame onBackToHub={backToHub} />;
      case 'whackamole':
        return <WhackAMoleGame onBackToHub={backToHub} />;
      case 'spaceshooter':
        return <SpaceShooterGame onBackToHub={backToHub} />;
      case 'quoridor':
        return <QuoridorGame onBackToHub={backToHub} />;
      case 'backgammon':
        return <BackgammonGame onBackToHub={backToHub} />;
      case 'hex':
        return <HexGame onBackToHub={backToHub} />;
      case 'poker':
        return <PokerGame onBackToHub={backToHub} />;
      case 'hearts':
        return <HeartsGame onBackToHub={backToHub} />;
      case 'bluff':
        return <BluffGame onBackToHub={backToHub} />;
      case 'petitbac':
        return <PetitBacGame onBackToHub={backToHub} />;
      case 'quiz':
        return <QuizGame onBackToHub={backToHub} />;
      case 'billiards':
        return <BilliardsGame onBackToHub={backToHub} />;
      case 'airhockey':
        return <AirHockeyGame onBackToHub={backToHub} />;
      case 'coupletruth':
        return <CoupleTruthGame onBackToHub={backToHub} />;
      case 'couplesync':
        return <CoupleSyncGame onBackToHub={backToHub} />;
      case 'couplewho':
        return <CoupleWhoGame onBackToHub={backToHub} />;
      case 'lovetrail':
        return <LoveTrailGame onBackToHub={backToHub} />;
    }
  };

  return (
    <>
      {renderScreen()}
      <OfflineIndicator />
    </>
  );
}
