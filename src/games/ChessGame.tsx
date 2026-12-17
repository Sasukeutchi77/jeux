import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { ChessPieceSvg } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

type Color = 'w' | 'b';
type PieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';

interface ChessPiece {
  color: Color;
  type: PieceType;
}

type Board = (ChessPiece | null)[][];

interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

interface ChessMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  castle?: 'K' | 'Q';
  enPassant?: { r: number; c: number };
  promote?: PieceType;
}

interface ChessSyncState {
  board: Board;
  castling: CastlingRights;
  epTarget: { r: number; c: number } | null;
  lastMove: { fromR: number; fromC: number; toR: number; toC: number } | null;
  capturedW: PieceType[];
  capturedB: PieceType[];
  moveHistory: string[];
}

const META = GAMES_CATALOG.find((g) => g.id === 'chess')!;

const PIECE_VALUES: Record<PieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

const UNICODE_PIECES: Record<Color, Record<PieceType, string>> = {
  w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' },
  b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' },
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function createInitialBoard(): Board {
  const b: Board = Array.from({ length: 8 }, () => Array<ChessPiece | null>(8).fill(null));
  const back: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  for (let c = 0; c < 8; c++) {
    b[0][c] = { color: 'b', type: back[c] };
    b[1][c] = { color: 'b', type: 'P' };
    b[6][c] = { color: 'w', type: 'P' };
    b[7][c] = { color: 'w', type: back[c] };
  }
  return b;
}

function createInitialSyncState(): ChessSyncState {
  return {
    board: createInitialBoard(),
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    epTarget: null,
    lastMove: null,
    capturedW: [],
    capturedB: [],
    moveHistory: [],
  };
}

function cloneBoard(board: Board): Board {
  return board.map((row) => row.map((p) => (p ? { ...p } : null)));
}

function isSquareAttacked(board: Board, r: number, c: number, byColor: Color): boolean {
  const pawnDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = r + pawnDir;
    const pc = c + dc;
    if (pr >= 0 && pr < 8 && pc >= 0 && pc < 8) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === 'P') return true;
    }
  }
  for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'N') return true;
    }
  }
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[nr][nc];
        if (p && p.color === byColor && p.type === 'K') return true;
      }
    }
  }
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'R' || p.type === 'Q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'B' || p.type === 'Q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return false;
}

function findKing(board: Board, color: Color): { r: number; c: number } | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'K') return { r, c };
    }
  }
  return null;
}

function isInCheck(board: Board, color: Color): boolean {
  const k = findKing(board, color);
  if (!k) return false;
  return isSquareAttacked(board, k.r, k.c, color === 'w' ? 'b' : 'w');
}

function applyMoveToBoard(board: Board, move: ChessMove): Board {
  const next = cloneBoard(board);
  const piece = next[move.fromR][move.fromC]!;
  next[move.fromR][move.fromC] = null;

  if (move.enPassant) {
    next[move.enPassant.r][move.enPassant.c] = null;
  }

  if (move.castle) {
    const row = piece.color === 'w' ? 7 : 0;
    if (move.castle === 'K') {
      next[row][5] = next[row][7];
      next[row][7] = null;
    } else {
      next[row][3] = next[row][0];
      next[row][0] = null;
    }
  }

  next[move.toR][move.toC] = move.promote
    ? { color: piece.color, type: move.promote }
    : piece;

  return next;
}

function getPseudoMoves(
  board: Board,
  color: Color,
  castling: CastlingRights,
  epTarget: { r: number; c: number } | null
): ChessMove[] {
  const moves: ChessMove[] = [];
  const opp: Color = color === 'w' ? 'b' : 'w';

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;

      if (p.type === 'P') {
        const dir = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;
        const promoRow = color === 'w' ? 0 : 7;
        const nr = r + dir;

        if (nr >= 0 && nr < 8 && !board[nr][c]) {
          moves.push({
            fromR: r,
            fromC: c,
            toR: nr,
            toC: c,
            promote: nr === promoRow ? 'Q' : undefined,
          });
          if (r === startRow && !board[r + dir * 2][c]) {
            moves.push({ fromR: r, fromC: c, toR: r + dir * 2, toC: c });
          }
        }
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            if (board[nr][nc] && board[nr][nc]!.color === opp) {
              moves.push({
                fromR: r,
                fromC: c,
                toR: nr,
                toC: nc,
                promote: nr === promoRow ? 'Q' : undefined,
              });
            } else if (epTarget && epTarget.r === nr && epTarget.c === nc) {
              moves.push({
                fromR: r,
                fromC: c,
                toR: nr,
                toC: nc,
                enPassant: { r, c: nc },
              });
            }
          }
        }
      } else if (p.type === 'N') {
        for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc]?.color !== color) {
            moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
          }
        }
      } else if (p.type === 'B' || p.type === 'R' || p.type === 'Q') {
        const dirs =
          p.type === 'B'
            ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
            : p.type === 'R'
            ? [[-1, 0], [1, 0], [0, -1], [0, 1]]
            : [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]];
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const target = board[nr][nc];
            if (!target) {
              moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
            } else {
              if (target.color === opp) {
                moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (p.type === 'K') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc]?.color !== color) {
              moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
            }
          }
        }
        const row = color === 'w' ? 7 : 0;
        if (r === row && c === 4 && !isSquareAttacked(board, row, 4, opp)) {
          const canK = color === 'w' ? castling.wK : castling.bK;
          const canQ = color === 'w' ? castling.wQ : castling.bQ;
          if (
            canK &&
            !board[row][5] &&
            !board[row][6] &&
            board[row][7]?.type === 'R' &&
            board[row][7]?.color === color &&
            !isSquareAttacked(board, row, 5, opp) &&
            !isSquareAttacked(board, row, 6, opp)
          ) {
            moves.push({ fromR: row, fromC: 4, toR: row, toC: 6, castle: 'K' });
          }
          if (
            canQ &&
            !board[row][3] &&
            !board[row][2] &&
            !board[row][1] &&
            board[row][0]?.type === 'R' &&
            board[row][0]?.color === color &&
            !isSquareAttacked(board, row, 3, opp) &&
            !isSquareAttacked(board, row, 2, opp)
          ) {
            moves.push({ fromR: row, fromC: 4, toR: row, toC: 2, castle: 'Q' });
          }
        }
      }
    }
  }
  return moves;
}

function getLegalMoves(
  board: Board,
  color: Color,
  castling: CastlingRights,
  epTarget: { r: number; c: number } | null
): ChessMove[] {
  return getPseudoMoves(board, color, castling, epTarget).filter((m) => {
    const sim = applyMoveToBoard(board, m);
    return !isInCheck(sim, color);
  });
}

function evaluateBoard(board: Board): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const centerBonus = (3.5 - Math.abs(3.5 - r)) * 4 + (3.5 - Math.abs(3.5 - c)) * 4;
      const val = PIECE_VALUES[p.type] + (p.type !== 'K' ? centerBonus : 0);
      score += p.color === 'b' ? val : -val;
    }
  }
  return score;
}

function orderChessMoves(board: Board, moves: ChessMove[]): ChessMove[] {
  return [...moves].sort((a, b) => {
    const capA = board[a.toR][a.toC] ? PIECE_VALUES[board[a.toR][a.toC]!.type] : 0;
    const capB = board[b.toR][b.toC] ? PIECE_VALUES[board[b.toR][b.toC]!.type] : 0;
    const promoA = a.promote ? 800 : 0;
    const promoB = b.promote ? 800 : 0;
    return capB + promoB - (capA + promoA);
  });
}

function alphaBetaChess(
  board: Board,
  castling: CastlingRights,
  depth: number,
  alpha: number,
  beta: number,
  turnColor: Color,
  branchCap: number
): number {
  const moves = getLegalMoves(board, turnColor, castling, null);
  if (moves.length === 0) {
    if (!isInCheck(board, turnColor)) return 0;
    return turnColor === 'b' ? -100000 - depth : 100000 + depth;
  }
  if (depth <= 0) {
    return evaluateBoard(board);
  }

  const ordered = orderChessMoves(board, moves).slice(0, branchCap);
  const maximizing = turnColor === 'b';
  let best = maximizing ? -Infinity : Infinity;
  const nextTurn: Color = turnColor === 'w' ? 'b' : 'w';

  for (const m of ordered) {
    const sim = applyMoveToBoard(board, m);
    const val = alphaBetaChess(sim, castling, depth - 1, alpha, beta, nextTurn, branchCap);
    if (maximizing) {
      if (val > best) best = val;
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    } else {
      if (val < best) best = val;
      beta = Math.min(beta, best);
      if (alpha >= beta) break;
    }
  }
  return best;
}

function formatAlgebraic(piece: ChessPiece, move: ChessMove, captured: boolean): string {
  if (move.castle === 'K') return 'O-O';
  if (move.castle === 'Q') return 'O-O-O';
  const p = piece.type === 'P' ? '' : piece.type;
  const x = captured ? 'x' : '';
  return `${p}${x}${FILES[move.toC]}${8 - move.toR}`;
}

export const ChessGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [board, setBoard] = useState<Board>(() => createInitialBoard());
  const [turn, setTurn] = useState<Color>('w');
  const [castling, setCastling] = useState<CastlingRights>({ wK: true, wQ: true, bK: true, bQ: true });
  const [epTarget, setEpTarget] = useState<{ r: number; c: number } | null>(null);
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [lastMove, setLastMove] = useState<{ fromR: number; fromC: number; toR: number; toC: number } | null>(null);
  const [capturedW, setCapturedW] = useState<PieceType[]>([]);
  const [capturedB, setCapturedB] = useState<PieceType[]>([]);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [pendingPromoMove, setPendingPromoMove] = useState<ChessMove | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const myColor: Color = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 'b' : 'w') : 'w';
  const legalMoves = getLegalMoves(board, turn, castling, epTarget);
  const inCheck = isInCheck(board, turn);

  const finishMatch = useCallback(
    (winnerColor: Color | 'draw') => {
      if (winnerColor === 'draw') {
        sound.playClick();
        recordGameResult('chess', false);
        setResult({
          title: 'Match nul (Pat)',
          subtitle: 'Aucun coup légal disponible mais le Roi n’est pas en échec.',
          won: false,
        });
      } else {
        const won = mode === 'local' ? true : winnerColor === myColor;
        if (won) sound.playWin();
        else sound.playLose();
        recordGameResult('chess', winnerColor === myColor);
        setResult({
          title:
            mode === 'ai'
              ? winnerColor === 'w'
                ? 'Victoire par Échec et Mat !'
                : "L'IA gagne par Échec et Mat"
              : mode === 'online'
              ? winnerColor === myColor
                ? 'Victoire par Échec et Mat !'
                : 'Échec et Mat — Défaite'
              : winnerColor === 'w'
              ? 'Les Blancs gagnent !'
              : 'Les Noirs gagnent !',
          subtitle: 'Le Roi adverse ne dispose d’aucun coup légal pour parer l’échec.',
          won,
        });
      }
      setPhase('GAME_OVER');
    },
    [mode, myColor]
  );

  const resetGame = useCallback(async () => {
    const fresh = createInitialSyncState();
    setBoard(fresh.board);
    setTurn('w');
    setCastling(fresh.castling);
    setEpTarget(null);
    setSelected(null);
    setLastMove(null);
    setCapturedW([]);
    setCapturedB([]);
    setMoveHistory([]);
    setPendingPromoMove(null);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, fresh);
    }
  }, [mode, onlineSession]);

  // Subscribe to Firebase room
  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as ChessSyncState;
          setBoard(parsed.board);
          setCastling(parsed.castling);
          setEpTarget(parsed.epTarget);
          setLastMove(parsed.lastMove);
          setCapturedW(parsed.capturedW ?? []);
          setCapturedB(parsed.capturedB ?? []);
          setMoveHistory(parsed.moveHistory ?? []);
          const nextT: Color = room.turn === 2 ? 'b' : 'w';
          setTurn(nextT);
          setSelected(null);
          if (room.status === 'finished') {
            if (room.winnerSlot === 0) finishMatch('draw');
            else if (room.winnerSlot) finishMatch(room.winnerSlot === 2 ? 'b' : 'w');
          } else if (room.status === 'playing') {
            setPhase('PLAYING');
          }
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const executeMove = useCallback(
    async (move: ChessMove) => {
      const movingPiece = board[move.fromR][move.fromC]!;
      const capturedPiece =
        board[move.toR][move.toC] ?? (move.enPassant ? board[move.enPassant.r][move.enPassant.c] : null);
      const next = applyMoveToBoard(board, move);

      if (capturedPiece) sound.playCapture();
      else sound.playMove();

      const nextCapW = capturedPiece?.color === 'w' ? [...capturedW, capturedPiece.type] : capturedW;
      const nextCapB = capturedPiece?.color === 'b' ? [...capturedB, capturedPiece.type] : capturedB;

      const nextCastling = { ...castling };
      if (movingPiece.type === 'K') {
        if (movingPiece.color === 'w') {
          nextCastling.wK = false;
          nextCastling.wQ = false;
        } else {
          nextCastling.bK = false;
          nextCastling.bQ = false;
        }
      }
      if (movingPiece.type === 'R') {
        if (move.fromR === 7 && move.fromC === 0) nextCastling.wQ = false;
        if (move.fromR === 7 && move.fromC === 7) nextCastling.wK = false;
        if (move.fromR === 0 && move.fromC === 0) nextCastling.bQ = false;
        if (move.fromR === 0 && move.fromC === 7) nextCastling.bK = false;
      }

      let nextEp: { r: number; c: number } | null = null;
      if (movingPiece.type === 'P' && Math.abs(move.toR - move.fromR) === 2) {
        nextEp = { r: (move.fromR + move.toR) / 2, c: move.fromC };
      }

      const nextLast = { fromR: move.fromR, fromC: move.fromC, toR: move.toR, toC: move.toC };
      const notation = formatAlgebraic(movingPiece, move, !!capturedPiece);
      const nextHistory = [...moveHistory, notation];

      setBoard(next);
      setCastling(nextCastling);
      setEpTarget(nextEp);
      setSelected(null);
      setLastMove(nextLast);
      setCapturedW(nextCapW);
      setCapturedB(nextCapB);
      setMoveHistory(nextHistory);

      const nextTurn: Color = turn === 'w' ? 'b' : 'w';
      const oppLegal = getLegalMoves(next, nextTurn, nextCastling, nextEp);
      const oppCheck = isInCheck(next, nextTurn);

      const syncPayload: ChessSyncState = {
        board: next,
        castling: nextCastling,
        epTarget: nextEp,
        lastMove: nextLast,
        capturedW: nextCapW,
        capturedB: nextCapB,
        moveHistory: nextHistory,
      };

      if (oppLegal.length === 0) {
        const winnerSlot = oppCheck ? (turn === 'w' ? 1 : 2) : 0;
        if (mode === 'online' && onlineSession) {
          await pushOnlineMove(onlineSession.room.code, syncPayload, turn === 'w' ? 1 : 2, winnerSlot);
        }
        finishMatch(oppCheck ? turn : 'draw');
        return;
      }

      setTurn(nextTurn);
      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(onlineSession.room.code, syncPayload, nextTurn === 'w' ? 1 : 2, null);
      }
    },
    [board, castling, turn, mode, capturedW, capturedB, moveHistory, onlineSession, finishMatch]
  );

  // AI Turn (Black)
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 'b') return;
    const moves = getLegalMoves(board, 'b', castling, epTarget);
    if (moves.length === 0) return;

    const timer = setTimeout(() => {
      let chosen: ChessMove;
      if (difficulty === 'easy') {
        const captures = moves.filter((m) => board[m.toR][m.toC] !== null);
        chosen =
          captures.length > 0 && Math.random() < 0.7
            ? captures[Math.floor(Math.random() * captures.length)]
            : moves[Math.floor(Math.random() * moves.length)];
      } else if (difficulty === 'medium') {
        const ordered = orderChessMoves(board, moves);
        let bestScore = -Infinity;
        let bestMoves: ChessMove[] = [];
        for (const m of ordered) {
          const sim1 = applyMoveToBoard(board, m);
          const oppMoves = getLegalMoves(sim1, 'w', castling, null);
          const sc =
            oppMoves.length === 0
              ? isInCheck(sim1, 'w')
                ? 100000
                : 0
              : evaluateBoard(sim1) + (Math.random() * 14 - 7);
          if (sc > bestScore) {
            bestScore = sc;
            bestMoves = [m];
          }
        }
        chosen = bestMoves[0] ?? moves[0];
      } else {
        const depth = difficulty === 'extreme' ? 2 : 1;
        const rootLimit = difficulty === 'extreme' ? 20 : 28;
        const childCap = difficulty === 'extreme' ? 14 : 22;
        const ordered = orderChessMoves(board, moves).slice(0, rootLimit);
        let bestScore = -Infinity;
        let bestMoves: ChessMove[] = [];
        for (const m of ordered) {
          const sim1 = applyMoveToBoard(board, m);
          const score = alphaBetaChess(sim1, castling, depth, -Infinity, Infinity, 'w', childCap);
          if (score > bestScore) {
            bestScore = score;
            bestMoves = [m];
          } else if (score === bestScore) {
            bestMoves.push(m);
          }
        }
        chosen = bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? moves[0];
      }
      executeMove(chosen);
    }, 550);

    return () => clearTimeout(timer);
  }, [phase, mode, turn, board, castling, epTarget, difficulty, executeMove]);

  const canActNow =
    phase === 'PLAYING' &&
    !pendingPromoMove &&
    (mode === 'local' || (mode === 'ai' && turn === 'w') || (mode === 'online' && turn === myColor));

  const handleSquareClick = (r: number, c: number) => {
    if (!canActNow) return;

    if (selected) {
      const valid = legalMoves.find(
        (m) => m.fromR === selected.r && m.fromC === selected.c && m.toR === r && m.toC === c
      );
      if (valid) {
        if (valid.promote) {
          sound.playClick();
          setPendingPromoMove(valid);
        } else {
          executeMove(valid);
        }
        return;
      }
    }

    const p = board[r][c];
    if (p && p.color === turn) {
      sound.playClick();
      setSelected({ r, c });
    } else {
      setSelected(null);
    }
  };

  const selectedMoves = selected
    ? legalMoves.filter((m) => m.fromR === selected.r && m.fromC === selected.c)
    : [];

  const matWhite = capturedB.reduce((s, t) => s + PIECE_VALUES[t] / 100, 0);
  const matBlack = capturedW.reduce((s, t) => s + PIECE_VALUES[t] / 100, 0);
  const diff = Math.round(matWhite - matBlack);

  return (
    <GameShell
      meta={META}
      phase={phase}
      mode={mode}
      difficulty={difficulty}
      onModeChange={setMode}
      onDifficultyChange={setDifficulty}
      onStart={resetGame}
      onRestart={resetGame}
      onBackToHub={onBackToHub}
      result={result}
      onlineInitialStateFactory={createInitialSyncState}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        const fresh = createInitialSyncState();
        setBoard(fresh.board);
        setTurn('w');
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-medium">
          <span className={`px-2.5 py-1 rounded-lg border ${turn === 'w' ? 'bg-white/15 border-white/40 text-white' : 'border-transparent text-slate-400'}`}>
            Blancs {mode === 'online' ? (myColor === 'w' ? '(Vous)' : '(Adv.)') : ''}
          </span>
          <span className="text-slate-600">·</span>
          <span className={`px-2.5 py-1 rounded-lg border ${turn === 'b' ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300' : 'border-transparent text-slate-400'}`}>
            Noirs {mode === 'online' ? (myColor === 'b' ? '(Vous)' : '(Adv.)') : mode === 'ai' ? '(IA)' : ''}
          </span>
          {inCheck && <span className="text-rose-400 font-bold">Échec !</span>}
        </div>
      }
    >
      <div className="flex flex-col items-center gap-2.5 w-full max-w-[520px] relative">
        <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 px-1 min-h-6">
          <div className="flex items-center gap-0.5 sm:gap-1">
            {capturedB.map((t, i) => (
              <ChessPieceSvg key={i} color="b" type={t} className="w-4 h-4" />
            ))}
            {diff > 0 && <span className="font-mono-num text-emerald-400 font-bold ml-1">+{diff}</span>}
          </div>
          <div className="font-mono-num text-[11px] text-slate-300 truncate max-w-[140px] sm:max-w-[200px]">
            {moveHistory.slice(-3).join(' · ')}
          </div>
          <div className="flex items-center gap-0.5 sm:gap-1">
            {diff < 0 && <span className="font-mono-num text-rose-400 font-bold mr-1">+{Math.abs(diff)}</span>}
            {capturedW.map((t, i) => (
              <ChessPieceSvg key={i} color="w" type={t} className="w-4 h-4" />
            ))}
          </div>
        </div>

        <div className="frame-walnut w-full aspect-square rounded-2xl p-2.5 sm:p-3.5 border border-amber-200/15">
          <div className="grid grid-cols-8 grid-rows-8 w-full h-full rounded-lg overflow-hidden ring-1 ring-amber-200/25 shadow-[inset_0_2px_10px_rgba(0,0,0,0.65)]">
            {board.map((row, r) =>
              row.map((piece, c) => {
                const isDark = (r + c) % 2 === 1;
                const isSelected = selected?.r === r && selected?.c === c;
                const isTarget = selectedMoves.some((m) => m.toR === r && m.toC === c);
                const isLast =
                  (lastMove?.fromR === r && lastMove?.fromC === c) ||
                  (lastMove?.toR === r && lastMove?.toC === c);
                const isKingCheck = inCheck && piece?.type === 'K' && piece.color === turn;

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleSquareClick(r, c)}
                    className={`relative flex items-center justify-center transition-colors ${
                      isDark
                        ? 'bg-gradient-to-br from-[#8B5A3C] to-[#6E4228]'
                        : 'bg-gradient-to-br from-[#F4E6CC] to-[#DFCAA4]'
                    } ${isLast ? 'shadow-[inset_0_0_0_2px_rgba(251,191,36,0.75)]' : ''} ${
                      isSelected ? 'ring-2 ring-inset ring-amber-300 brightness-110' : ''
                    } ${isKingCheck ? 'bg-none bg-rose-600/85' : ''} ${
                      isTarget || (canActNow && piece && piece.color === turn) ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    {c === 0 && (
                      <span className={`pointer-events-none absolute top-0.5 left-1 text-[9px] font-mono-num font-bold opacity-60 ${isDark ? 'text-amber-100' : 'text-amber-950'}`}>
                        {8 - r}
                      </span>
                    )}
                    {r === 7 && (
                      <span className={`pointer-events-none absolute bottom-0.5 right-1 text-[9px] font-mono-num font-bold opacity-60 ${isDark ? 'text-amber-100' : 'text-amber-950'}`}>
                        {FILES[c]}
                      </span>
                    )}

                    {isTarget && !piece && (
                      <span className="w-3.5 h-3.5 rounded-full bg-slate-950/35 ring-4 ring-slate-950/10" />
                    )}
                    {isTarget && piece && (
                      <span className="absolute inset-1 rounded-full border-[3.5px] border-rose-500/85 pointer-events-none shadow-sm" />
                    )}
                    {piece && (
                      <div className={`w-full h-full flex items-center justify-center transition-transform duration-150 ${isSelected ? 'scale-110 -translate-y-0.5' : ''}`}>
                        <ChessPieceSvg color={piece.color} type={piece.type} />
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Promotion Piece Chooser */}
        {pendingPromoMove && (
          <div className="absolute inset-0 bg-black/75 rounded-2xl flex items-center justify-center z-20 p-4">
            <div className="bg-[#161F33] border border-white/15 rounded-2xl p-5 text-center animate-pop-in">
              <div className="text-sm font-bold text-white mb-3">Choisissez la promotion</div>
              <div className="flex gap-3">
                {(['Q', 'R', 'B', 'N'] as PieceType[]).map((pt) => (
                  <button
                    key={pt}
                    type="button"
                    onClick={() => {
                      const mv = { ...pendingPromoMove, promote: pt };
                      setPendingPromoMove(null);
                      executeMove(mv);
                    }}
                    className="w-14 h-14 rounded-xl bg-[#0F172A] hover:bg-amber-500/25 border border-white/15 p-1.5 flex items-center justify-center cursor-pointer"
                  >
                    <ChessPieceSvg color={turn} type={pt} className="w-full h-full" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </GameShell>
  );
};
