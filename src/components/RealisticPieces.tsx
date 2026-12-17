import React, { useId } from 'react';
import { Lock } from 'lucide-react';

/* =========================================================================
   1. SCULPTED STAUNTON CHESS PIECES (Ivory vs Obsidian)
   ========================================================================= */

export type ChessColor = 'w' | 'b';
export type ChessPieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';

export const ChessPieceSvg: React.FC<{
  color: ChessColor;
  type: ChessPieceType;
  className?: string;
}> = ({ color, type, className = 'w-[82%] h-[82%]' }) => {
  const isWhite = color === 'w';
  const fillLight = isWhite ? '#FFFDF7' : '#475569';
  const fillMid = isWhite ? '#EFE5CE' : '#1E293B';
  const fillDark = isWhite ? '#C9B996' : '#090D16';
  const stroke = isWhite ? '#5C4B32' : '#020617';
  const detail = isWhite ? '#8A7350' : '#94A3B8';
  const gradId = `chess-${color}-${type}`;

  return (
    <svg
      viewBox="0 0 48 48"
      className={`${className} drop-shadow-[0_3px_3px_rgba(0,0,0,0.5)] select-none`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={fillLight} />
          <stop offset="55%" stopColor={fillMid} />
          <stop offset="100%" stopColor={fillDark} />
        </linearGradient>
      </defs>

      {type === 'P' && (
        <g stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="24" cy="41.5" rx="12" ry="2.2" fill="rgba(0,0,0,0.22)" stroke="none" />
          <circle cx="24" cy="14" r="5.5" fill={`url(#${gradId})`} />
          <path d="M19 20.5 H29 C28 24.5 28.5 29 31 33 H17 C19.5 29 20 24.5 19 20.5 Z" fill={`url(#${gradId})`} />
          <rect x="17.5" y="19" width="13" height="2.4" rx="1.2" fill={`url(#${gradId})`} />
          <path d="M14 36 C14 34 16 33 17 33 H31 C32 33 34 34 34 36 V39 H14 V36 Z" fill={`url(#${gradId})`} />
          <rect x="12" y="39" width="24" height="3" rx="1.5" fill={`url(#${gradId})`} />
          <path d="M22 11.8 A3 3 0 0 1 25.5 11.2" stroke={isWhite ? '#FFFFFF' : '#CBD5E1'} strokeOpacity="0.6" strokeWidth="1.2" fill="none" />
        </g>
      )}

      {type === 'R' && (
        <g stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="24" cy="41.5" rx="13" ry="2.2" fill="rgba(0,0,0,0.22)" stroke="none" />
          <path
            d="M14 10 H17.5 V13.5 H21.5 V10 H26.5 V13.5 H30.5 V10 H34 V17.5 L31 20 V33 L34 36 V39 H14 V36 L17 33 V20 L14 17.5 Z"
            fill={`url(#${gradId})`}
          />
          <line x1="17" y1="20" x2="31" y2="20" stroke={detail} strokeWidth="1.2" />
          <line x1="17" y1="33" x2="31" y2="33" stroke={detail} strokeWidth="1.2" />
          <rect x="12" y="39" width="24" height="3" rx="1.5" fill={`url(#${gradId})`} />
        </g>
      )}

      {type === 'N' && (
        <g stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="24" cy="41.5" rx="13" ry="2.2" fill="rgba(0,0,0,0.22)" stroke="none" />
          <path
            d="M15 39 L16.5 34 C17.5 30 20 27.5 22 24.5 C20 24.5 16.5 25.5 14 26 C12.5 25.5 11.5 23.5 12.5 21.5 C14 18.5 16.5 15 20.5 12 L21.5 8.5 L25.5 11 C31 11.5 35 16.5 35 24.5 C35 29.5 33.5 33 32.5 35 L34 39 Z"
            fill={`url(#${gradId})`}
          />
          <circle cx="19.5" cy="17.5" r="1.1" fill={detail} stroke="none" />
          <path d="M27.5 15 C30.5 17 32 21.5 31.5 27" stroke={detail} strokeWidth="1.2" fill="none" />
          <rect x="12" y="39" width="24" height="3" rx="1.5" fill={`url(#${gradId})`} />
        </g>
      )}

      {type === 'B' && (
        <g stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="24" cy="41.5" rx="12.5" ry="2.2" fill="rgba(0,0,0,0.22)" stroke="none" />
          <circle cx="24" cy="8.5" r="2.2" fill={`url(#${gradId})`} />
          <path
            d="M24 11 C19.5 14 17 19.5 18 25 C18.5 28 19.5 30.5 17 34 H31 C28.5 30.5 29.5 28 30 25 C31 19.5 28.5 14 24 11 Z"
            fill={`url(#${gradId})`}
          />
          <line x1="21.5" y1="18" x2="26.5" y2="23" stroke={detail} strokeWidth="1.5" />
          <line x1="26.5" y1="18" x2="21.5" y2="23" stroke={detail} strokeWidth="1.5" />
          <rect x="17" y="29" width="14" height="2.2" rx="1" fill={`url(#${gradId})`} />
          <path d="M14.5 36.5 C14.5 34.5 16.5 34 17 34 H31 C31.5 34 33.5 34.5 33.5 36.5 V39 H14.5 Z" fill={`url(#${gradId})`} />
          <rect x="12" y="39" width="24" height="3" rx="1.5" fill={`url(#${gradId})`} />
        </g>
      )}

      {type === 'Q' && (
        <g stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="24" cy="41.5" rx="13" ry="2.2" fill="rgba(0,0,0,0.22)" stroke="none" />
          <path
            d="M11 16 L17.5 25 L20 12 L24 23.5 L28 12 L30.5 25 L37 16 L33 34 H15 Z"
            fill={`url(#${gradId})`}
          />
          <circle cx="10.5" cy="14.5" r="1.7" fill={`url(#${gradId})`} />
          <circle cx="20" cy="10.5" r="1.7" fill={`url(#${gradId})`} />
          <circle cx="28" cy="10.5" r="1.7" fill={`url(#${gradId})`} />
          <circle cx="37.5" cy="14.5" r="1.7" fill={`url(#${gradId})`} />
          <line x1="15.5" y1="31.5" x2="32.5" y2="31.5" stroke={detail} strokeWidth="1.2" />
          <path d="M14 36.5 C14 34.5 15.5 34 16 34 H32 C32.5 34 34 34.5 34 36.5 V39 H14 Z" fill={`url(#${gradId})`} />
          <rect x="12" y="39" width="24" height="3" rx="1.5" fill={`url(#${gradId})`} />
        </g>
      )}

      {type === 'K' && (
        <g stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="24" cy="41.5" rx="13" ry="2.2" fill="rgba(0,0,0,0.22)" stroke="none" />
          <line x1="24" y1="6.5" x2="24" y2="14" stroke={stroke} strokeWidth="2.2" />
          <line x1="20.5" y1="9.5" x2="27.5" y2="9.5" stroke={stroke} strokeWidth="2.2" />
          <path
            d="M24 14.5 C21 14.5 19.5 16.5 19.5 18.5 C15 17 11.5 20 12.5 25 C13.5 29.5 16.5 32.5 16.5 34 H31.5 C31.5 32.5 34.5 29.5 35.5 25 C36.5 20 33 17 28.5 18.5 C28.5 16.5 27 14.5 24 14.5 Z"
            fill={`url(#${gradId})`}
          />
          <path d="M24 17.5 V32" stroke={detail} strokeWidth="1.1" />
          <path d="M14 36.5 C14 34.5 16 34 16.5 34 H31.5 C32 34 34 34.5 34 36.5 V39 H14 Z" fill={`url(#${gradId})`} />
          <rect x="12" y="39" width="24" height="3" rx="1.5" fill={`url(#${gradId})`} />
        </g>
      )}
    </svg>
  );
};

/* =========================================================================
   2. 3D CASINO IVORY DIE (Yams & Ludo)
   ========================================================================= */

const DIE_PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 23], [72, 23], [28, 50], [72, 50], [28, 77], [72, 77]],
};

export const RealisticDie: React.FC<{
  value: number;
  held?: boolean;
  rolling?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  sizeClass?: string;
}> = ({ value, held = false, rolling = false, disabled = false, onClick, sizeClass = 'w-full aspect-square' }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`relative rounded-xl p-1.5 transition-all duration-150 ${sizeClass} ${
      held ? 'dice-3d-held -translate-y-1.5 ring-2 ring-amber-300' : 'dice-3d-ivory'
    } ${rolling ? 'animate-dice-tumble' : ''} ${
      !disabled ? 'hover:-translate-y-1 active:translate-y-0.5 cursor-pointer' : 'cursor-default'
    }`}
    aria-label={`Dé ${value}${held ? ' (verrouillé)' : ''}`}
  >
    <div className="w-full h-full rounded-lg bg-gradient-to-br from-white/55 to-black/5 p-0.5">
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {(DIE_PIPS[value] ?? DIE_PIPS[1]).map(([cx, cy], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy + 2} r={value === 1 ? 12.5 : 9.8} fill="rgba(255,255,255,0.75)" />
            <circle
              cx={cx}
              cy={cy}
              r={value === 1 ? 12.5 : 9.8}
              fill={value === 1 ? '#BE123C' : '#0F172A'}
            />
          </g>
        ))}
      </svg>
    </div>
    {held && (
      <span className="absolute -top-2 -right-1.5 w-5 h-5 rounded-full bg-slate-950 border border-amber-400 flex items-center justify-center shadow-md">
        <Lock className="w-2.5 h-2.5 text-amber-400" />
      </span>
    )}
  </button>
);

/* =========================================================================
   3. AUTHENTIC UNO CARD VISUAL
   ========================================================================= */

export type RealisticUnoColor = 'red' | 'blue' | 'green' | 'yellow' | 'wild';
export type RealisticUnoValue =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';

const UNO_PALETTE: Record<RealisticUnoColor, { grad: string; text: string; accent: string }> = {
  red: { grad: 'from-[#EF4444] via-[#DC2626] to-[#991B1B]', text: '#DC2626', accent: '#FCA5A5' },
  blue: { grad: 'from-[#3B82F6] via-[#2563EB] to-[#1E3A8A]', text: '#2563EB', accent: '#93C5FD' },
  green: { grad: 'from-[#10B981] via-[#059669] to-[#064E3B]', text: '#059669', accent: '#6EE7B7' },
  yellow: { grad: 'from-[#FACC15] via-[#EAB308] to-[#CA8A04]', text: '#CA8A04', accent: '#FEF08A' },
  wild: { grad: 'from-[#1E293B] via-[#0F172A] to-[#020617]', text: '#0F172A', accent: '#CBD5E1' },
};

function unoShortLabel(value: RealisticUnoValue): string {
  switch (value) {
    case 'skip': return '⊘';
    case 'reverse': return '⇄';
    case 'draw2': return '+2';
    case 'wild': return 'W';
    case 'wild4': return '+4';
    default: return value;
  }
}

export const UnoCardVisual: React.FC<{
  color: RealisticUnoColor;
  value: RealisticUnoValue;
  activeWildColor?: 'red' | 'blue' | 'green' | 'yellow';
  size?: 'hand' | 'table';
}> = ({ color, value, activeWildColor, size = 'hand' }) => {
  const effectiveColor = color === 'wild' && activeWildColor && size === 'table' ? activeWildColor : color;
  const pal = UNO_PALETTE[effectiveColor];
  const cornerText = unoShortLabel(value);
  const isAction = value === 'draw2' || value === 'wild4' || value === 'wild';

  return (
    <div
      className={`relative w-full h-full rounded-[11px] bg-white p-[3px] shadow-[0_6px_14px_rgba(0,0,0,0.48)] overflow-hidden select-none`}
    >
      <div className={`relative w-full h-full rounded-[8px] bg-gradient-to-br ${pal.grad} overflow-hidden flex items-center justify-center`}>
        {/* Subtle inner white gloss highlight */}
        <div className="absolute inset-0 bg-gradient-to-tr from-black/20 via-transparent to-white/25 pointer-events-none" />

        {/* Tilted central oval */}
        <div
          className={`absolute inset-x-[12%] inset-y-[16%] rounded-full border-2 border-white/90 -rotate-18 shadow-inner ${
            color === 'wild' && size === 'hand' ? 'overflow-hidden bg-slate-900' : 'bg-white/15'
          }`}
        >
          {color === 'wild' && size === 'hand' && (
            <div className="grid grid-cols-2 grid-rows-2 w-full h-full">
              <div className="bg-red-500" />
              <div className="bg-blue-500" />
              <div className="bg-amber-400" />
              <div className="bg-emerald-500" />
            </div>
          )}
        </div>

        {/* Top-left corner index */}
        <span
          className={`absolute top-1 left-1.5 font-display font-extrabold leading-none text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.7)] ${
            size === 'table' ? 'text-xs' : 'text-[10px]'
          }`}
        >
          {cornerText}
        </span>

        {/* Bottom-right inverted corner index */}
        <span
          className={`absolute bottom-1 right-1.5 rotate-180 font-display font-extrabold leading-none text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.7)] ${
            size === 'table' ? 'text-xs' : 'text-[10px]'
          }`}
        >
          {cornerText}
        </span>

        {/* Center emblem */}
        <div className="relative z-10 flex items-center justify-center">
          {value === 'draw2' ? (
            <div className="relative flex items-center justify-center">
              <div className="w-4 h-6 rounded-[3px] bg-white border border-black/20 -rotate-12 -translate-x-1 shadow-sm" />
              <div className="w-4 h-6 rounded-[3px] bg-white border border-black/20 rotate-6 translate-x-1 -translate-y-1 shadow-md flex items-center justify-center">
                <span className="font-display font-black text-[9px]" style={{ color: pal.text }}>+2</span>
              </div>
            </div>
          ) : value === 'wild4' ? (
            <div className="relative w-8 h-7 flex items-center justify-center">
              <span className="absolute top-0 left-0 w-3.5 h-5 rounded-[2px] bg-red-500 border border-white -rotate-12 shadow" />
              <span className="absolute top-0 right-0 w-3.5 h-5 rounded-[2px] bg-blue-500 border border-white rotate-12 shadow" />
              <span className="absolute bottom-0 left-1 w-3.5 h-5 rounded-[2px] bg-amber-400 border border-white -rotate-6 shadow" />
              <span className="absolute bottom-0 right-1 w-3.5 h-5 rounded-[2px] bg-emerald-500 border border-white rotate-6 shadow" />
            </div>
          ) : (
            <span
              className={`font-display font-black text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.7)] ${
                isAction
                  ? size === 'table' ? 'text-xl' : 'text-sm'
                  : size === 'table' ? 'text-3xl md:text-4xl' : 'text-xl md:text-2xl'
              }`}
            >
              {cornerText}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
   4. IVORY-BONE DOMINO TILE WITH BRASS SPINNER RIVET
   ========================================================================= */

const DOMINO_PIPS: Record<number, [number, number][]> = {
  0: [],
  1: [[50, 50]],
  2: [[27, 27], [73, 73]],
  3: [[27, 27], [50, 50], [73, 73]],
  4: [[27, 27], [73, 27], [27, 73], [73, 73]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[27, 22], [73, 22], [27, 50], [73, 50], [27, 78], [73, 78]],
};

const PIP_COLORS: Record<number, string> = {
  1: '#BE123C',
  2: '#1E293B',
  3: '#0F766E',
  4: '#1D4ED8',
  5: '#B45309',
  6: '#0F172A',
};

export const DominoHalfSvg: React.FC<{ value: number }> = ({ value }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full">
    {(DOMINO_PIPS[value] ?? []).map(([cx, cy], idx) => (
      <g key={idx}>
        <circle cx={cx} cy={cy + 2.5} r="9.5" fill="rgba(255,255,255,0.85)" />
        <circle cx={cx} cy={cy} r="9.5" fill={PIP_COLORS[value] ?? '#0F172A'} />
        <circle cx={cx - 2} cy={cy - 2} r="2.2" fill="rgba(255,255,255,0.22)" />
      </g>
    ))}
  </svg>
);

export const DominoTileVisual: React.FC<{
  a: number;
  b: number;
  orientation: 'horizontal' | 'vertical';
}> = ({ a, b, orientation }) => {
  if (orientation === 'horizontal') {
    return (
      <div className="domino-bone-tile relative w-full h-full rounded-lg border border-[#C7B99D] flex items-center p-0.5">
        <div className="w-1/2 h-full p-0.5">
          <DominoHalfSvg value={a} />
        </div>
        <div className="relative h-[76%] w-[2px] bg-gradient-to-b from-slate-400 via-slate-600 to-slate-400 flex items-center justify-center shrink-0">
          <span className="w-2 h-2 rounded-full bg-gradient-to-br from-amber-200 via-amber-500 to-amber-700 border border-amber-900/50 shadow-xs" />
        </div>
        <div className="w-1/2 h-full p-0.5">
          <DominoHalfSvg value={b} />
        </div>
      </div>
    );
  }

  return (
    <div className="domino-bone-tile relative w-full h-full rounded-xl border border-[#C7B99D] flex flex-col items-center p-0.5">
      <div className="w-full h-1/2 p-1">
        <DominoHalfSvg value={a} />
      </div>
      <div className="relative w-[76%] h-[2px] bg-gradient-to-r from-slate-400 via-slate-600 to-slate-400 flex items-center justify-center shrink-0">
        <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-amber-200 via-amber-500 to-amber-700 border border-amber-900/50 shadow-xs" />
      </div>
      <div className="w-full h-1/2 p-1">
        <DominoHalfSvg value={b} />
      </div>
    </div>
  );
};

/* =========================================================================
   5. CASINO PLAYING CARD (Blackjack, Solitaire, La Bataille)
   ========================================================================= */

export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export const SUIT_SYMBOL: Record<CardSuit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export function cardRankLabel(rank: number): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'V';
  if (rank === 12) return 'D';
  if (rank === 13) return 'R';
  return String(rank);
}

export const PlayingCardBack: React.FC<{ className?: string }> = ({
  className = 'w-16 h-24',
}) => (
  <div
    className={`rounded-xl bg-white p-[3px] shadow-[0_6px_14px_rgba(0,0,0,0.45)] select-none ${className}`}
  >
    <div className="w-full h-full rounded-[8px] bg-gradient-to-br from-rose-900 via-red-950 to-slate-950 border border-amber-300/60 flex items-center justify-center relative overflow-hidden">
      <div
        className="w-[74%] h-[78%] rounded border border-amber-300/45 flex items-center justify-center"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(251,191,36,0.09) 0 4px, transparent 4px 8px)',
        }}
      >
        <div className="w-5 h-5 rotate-45 border border-amber-300/70 bg-amber-400/15" />
      </div>
    </div>
  </div>
);

export const PlayingCardVisual: React.FC<{
  suit: CardSuit;
  rank: number;
  selected?: boolean;
  compact?: boolean;
  className?: string;
}> = ({ suit, rank, selected = false, compact = false, className = 'w-16 h-24' }) => {
  const isRed = suit === 'hearts' || suit === 'diamonds';
  const colorCls = isRed ? 'text-rose-600' : 'text-slate-900';
  const label = cardRankLabel(rank);
  const symbol = SUIT_SYMBOL[suit];
  const isFace = rank >= 11;

  return (
    <div
      className={`relative rounded-xl bg-gradient-to-b from-[#FFFFFF] to-[#F3EFE4] border transition-transform select-none flex flex-col justify-between shadow-[0_6px_14px_rgba(0,0,0,0.42)] ${
        selected
          ? 'border-amber-400 ring-2 ring-amber-400 -translate-y-1.5'
          : 'border-[#D4CCB8]'
      } ${compact ? 'p-1' : 'p-1.5'} ${className}`}
    >
      <div className={`flex flex-col items-center leading-none self-start font-display font-extrabold ${colorCls}`}>
        <span className={compact ? 'text-[11px]' : 'text-xs sm:text-sm'}>{label}</span>
        <span className={compact ? 'text-[10px]' : 'text-xs'}>{symbol}</span>
      </div>

      <div className={`flex items-center justify-center ${colorCls}`}>
        {isFace ? (
          <div className="px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 flex flex-col items-center leading-none">
            <span className={compact ? 'text-sm font-black' : 'text-lg sm:text-xl font-black'}>
              {label}
            </span>
            <span className="text-[10px]">{symbol}</span>
          </div>
        ) : (
          <span className={compact ? 'text-xl leading-none' : 'text-2xl sm:text-3xl leading-none'}>
            {symbol}
          </span>
        )}
      </div>

      {!compact && (
        <div className={`flex flex-col items-center leading-none self-end rotate-180 font-display font-extrabold ${colorCls}`}>
          <span className="text-xs sm:text-sm">{label}</span>
          <span className="text-xs">{symbol}</span>
        </div>
      )}
    </div>
  );
};

/* =========================================================================
   6. REALISTIC TOP-DOWN NAVAL VESSELS (Bataille Navale)
   ========================================================================= */

export type NavalShipId = 'carrier' | 'battleship' | 'cruiser' | 'submarine' | 'destroyer';

const SHIP_LENGTHS: Record<NavalShipId, number> = {
  carrier: 5,
  battleship: 4,
  cruiser: 3,
  submarine: 3,
  destroyer: 2,
};

export const BattleshipVesselSvg: React.FC<{
  shipId: NavalShipId;
  horizontal?: boolean;
  sunk?: boolean;
  preview?: 'valid' | 'invalid';
  className?: string;
}> = ({ shipId, horizontal = true, sunk = false, preview, className = 'w-full h-full' }) => {
  const rawUid = useId();
  const uid = rawUid.replace(/:/g, '');
  const len = SHIP_LENGTHS[shipId];
  const W = len * 100;
  const H = 100;

  const hullLight = sunk ? '#475569' : '#94A3B8';
  const hullMid = sunk ? '#1E293B' : '#64748B';
  const hullDark = sunk ? '#090E17' : '#334155';
  const deckColor = sunk ? '#1E2430' : '#475569';
  const teakLight = sunk ? '#4A3628' : '#C89B62';
  const teakDark = sunk ? '#2B1F17' : '#9A6F3C';
  const turretFill = sunk ? '#334155' : '#CBD5E1';
  const turretStroke = sunk ? '#0F172A' : '#1E293B';

  const opacityCls = preview === 'valid'
    ? 'opacity-80 drop-shadow-[0_0_10px_rgba(34,211,238,0.85)]'
    : preview === 'invalid'
    ? 'opacity-65 drop-shadow-[0_0_10px_rgba(244,63,94,0.9)] hue-rotate-[-35deg] saturate-150'
    : sunk
    ? 'opacity-90 drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]'
    : 'drop-shadow-[0_5px_9px_rgba(0,0,0,0.68)]';

  return (
    <svg
      viewBox={horizontal ? `0 0 ${W} ${H}` : `0 0 ${H} ${W}`}
      preserveAspectRatio="none"
      className={`${className} select-none pointer-events-none ${opacityCls}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`hull-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={hullLight} />
          <stop offset="48%" stopColor={hullMid} />
          <stop offset="100%" stopColor={hullDark} />
        </linearGradient>
        <linearGradient id={`teak-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={teakDark} />
          <stop offset="50%" stopColor={teakLight} />
          <stop offset="100%" stopColor={teakDark} />
        </linearGradient>
        <linearGradient id={`sub-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={sunk ? '#334155' : '#475569'} />
          <stop offset="38%" stopColor={sunk ? '#1E293B' : '#1E293B'} />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <linearGradient id={`wake-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(186,230,253,0.45)" />
          <stop offset="100%" stopColor="rgba(186,230,253,0)" />
        </linearGradient>
      </defs>

      <g transform={horizontal ? undefined : `translate(${H}, 0) rotate(90)`}>
        {/* Water Wake Trail behind stern (left side) */}
        {!preview && (
          <g opacity={sunk ? 0.15 : 0.72}>
            <path
              d={`M 26 30 Q 8 24 0 18 L 0 82 Q 8 76 26 70 Z`}
              fill={`url(#wake-${uid})`}
            />
            <path
              d={`M ${W - 30} 50 Q ${W - 10} 26 ${W - 42} 14 M ${W - 30} 50 Q ${W - 10} 74 ${W - 42} 86`}
              stroke="rgba(224,242,254,0.48)"
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* ==================== 1. PORTE-AVIONS (500 x 100) ==================== */}
        {shipId === 'carrier' && (
          <g>
            {/* Submerged Lower Hull Shadow */}
            <path
              d="M 18 24 L 468 20 L 494 50 L 468 80 L 18 76 Z"
              fill="rgba(2, 6, 23, 0.55)"
              transform="translate(0, 4)"
            />
            {/* Lower Steel Hull */}
            <path
              d="M 16 24 L 470 20 L 493 50 L 470 80 L 16 76 C 10 62 10 38 16 24 Z"
              fill={`url(#hull-${uid})`}
              stroke="#0F172A"
              strokeWidth="2"
            />
            {/* Cantilevered Angled Flight Deck */}
            <path
              d="M 20 18 L 285 12 L 365 8 L 468 18 L 486 44 L 486 58 L 466 84 L 180 88 L 95 82 L 20 78 Z"
              fill={sunk ? '#1E242E' : '#334155'}
              stroke="#CBD5E1"
              strokeOpacity="0.45"
              strokeWidth="1.8"
            />
            {/* Runway Non-Skid Texture & Angled Landing Strip */}
            <path
              d="M 38 28 L 450 26 L 450 72 L 175 78 L 38 66 Z"
              fill={sunk ? '#141923' : '#263244'}
            />
            {/* Angled Runway White & Amber Markings */}
            <line x1="42" y1="54" x2="365" y2="21" stroke="#F8FAFC" strokeWidth="2.4" strokeDasharray="16 10" strokeOpacity={sunk ? 0.25 : 0.85} />
            <line x1="40" y1="68" x2="375" y2="33" stroke="#F59E0B" strokeWidth="1.6" strokeOpacity={sunk ? 0.25 : 0.75} />
            <line x1="36" y1="36" x2="352" y2="11" stroke="#EF4444" strokeWidth="1.5" strokeOpacity={sunk ? 0.2 : 0.7} />
            {/* Bow Catapult Tracks */}
            <line x1="335" y1="43" x2="474" y2="43" stroke="#E2E8F0" strokeWidth="1.8" strokeDasharray="8 6" strokeOpacity="0.65" />
            <line x1="335" y1="59" x2="474" y2="59" stroke="#E2E8F0" strokeWidth="1.8" strokeDasharray="8 6" strokeOpacity="0.65" />
            {/* Elevator Platform Notches */}
            <rect x="295" y="75" width="38" height="11" rx="1.5" fill="#475569" stroke="#94A3B8" strokeWidth="1" />
            <rect x="115" y="13" width="34" height="10" rx="1.5" fill="#475569" stroke="#94A3B8" strokeWidth="1" />
            {/* Starboard Control Island / Superstructure */}
            <g transform="translate(215, 64)">
              <rect x="0" y="0" width="66" height="20" rx="4" fill="#94A3B8" stroke="#0F172A" strokeWidth="1.6" />
              <rect x="10" y="3" width="26" height="14" rx="2" fill="#CBD5E1" stroke="#334155" strokeWidth="1" />
              <rect x="40" y="4" width="16" height="11" rx="2" fill="#1E293B" />
              <circle cx="24" cy="10" r="4.5" fill="#E2E8F0" stroke="#0F172A" strokeWidth="1" />
              <line x1="24" y1="5" x2="24" y2="15" stroke="#0F172A" strokeWidth="1.2" />
            </g>
            {/* Parked Swept-Wing Fighter Jets on Deck */}
            {!sunk && (
              <>
                <g transform="translate(390, 29) rotate(-18)">
                  <polygon points="14,0 -6,-7 -3,0 -6,7" fill="#E2E8F0" stroke="#0F172A" strokeWidth="0.9" />
                  <polygon points="-4,-3 -10,-5 -8,0 -10,5 -4,3" fill="#94A3B8" />
                </g>
                <g transform="translate(155, 29) rotate(14)">
                  <polygon points="14,0 -6,-7 -3,0 -6,7" fill="#CBD5E1" stroke="#0F172A" strokeWidth="0.9" />
                  <polygon points="-4,-3 -10,-5 -8,0 -10,5 -4,3" fill="#64748B" />
                </g>
                <g transform="translate(340, 70) rotate(-32)">
                  <polygon points="13,0 -6,-6.5 -3,0 -6,6.5" fill="#E2E8F0" stroke="#0F172A" strokeWidth="0.9" />
                </g>
              </>
            )}
          </g>
        )}

        {/* ==================== 2. CUIRASSE / CROISEUR (400 x 100) ==================== */}
        {shipId === 'battleship' && (
          <g>
            {/* Armored Steel Hull */}
            <path
              d="M 14 28 C 60 15 245 14 315 22 C 355 27 380 39 394 50 C 380 61 355 73 315 78 C 245 86 60 85 14 72 C 7 60 7 40 14 28 Z"
              fill={`url(#hull-${uid})`}
              stroke="#0F172A"
              strokeWidth="2.2"
            />
            {/* Teak Wooden Main Deck */}
            <path
              d="M 24 33 C 68 23 240 22 308 28 C 340 33 364 42 377 50 C 364 58 340 67 308 72 C 240 78 68 77 24 67 Z"
              fill={`url(#teak-${uid})`}
              stroke="#475569"
              strokeWidth="1.5"
            />
            {/* Anchor Chains & Bow Capstan */}
            <line x1="335" y1="45" x2="365" y2="48" stroke="#1E293B" strokeWidth="1.6" strokeDasharray="3 2" />
            <line x1="335" y1="55" x2="365" y2="52" stroke="#1E293B" strokeWidth="1.6" strokeDasharray="3 2" />
            {/* Fore Main Dual-Gun Turret #1 */}
            <g transform="translate(302, 50)">
              <circle cx="0" cy="0" r="14" fill="#64748B" stroke="#0F172A" strokeWidth="1.4" />
              <line x1="8" y1="-4.5" x2="36" y2="-4.5" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />
              <line x1="8" y1="4.5" x2="36" y2="4.5" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />
              <rect x="-11" y="-9.5" width="21" height="19" rx="5" fill={turretFill} stroke={turretStroke} strokeWidth="1.5" />
            </g>
            {/* Fore Elevated Dual-Gun Turret #2 */}
            <g transform="translate(256, 50)">
              <circle cx="0" cy="0" r="13" fill="#475569" stroke="#0F172A" strokeWidth="1.4" />
              <line x1="7" y1="-4" x2="32" y2="-4" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
              <line x1="7" y1="4" x2="32" y2="4" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
              <rect x="-10" y="-8.5" width="19" height="17" rx="4.5" fill={turretFill} stroke={turretStroke} strokeWidth="1.5" />
            </g>
            {/* Tiered Command Bridge, Citadel & Smokestack */}
            <g transform="translate(132, 29)">
              <rect x="0" y="2" width="102" height="38" rx="8" fill="#64748B" stroke="#0F172A" strokeWidth="1.6" />
              <rect x="14" y="6" width="70" height="30" rx="6" fill="#94A3B8" stroke="#1E293B" strokeWidth="1.2" />
              <rect x="52" y="10" width="24" height="22" rx="4" fill="#CBD5E1" stroke="#0F172A" strokeWidth="1.2" />
              {/* Radar Bridge Wings */}
              <rect x="58" y="-2" width="10" height="46" rx="2" fill="#E2E8F0" stroke="#334155" strokeWidth="1.1" />
              {/* Smokestack Funnel */}
              <ellipse cx="32" cy="21" rx="9" ry="7" fill="#334155" stroke="#0F172A" strokeWidth="1.4" />
              <ellipse cx="32" cy="21" rx="5" ry="3.8" fill="#090D16" />
              {/* Lifeboats */}
              <ellipse cx="22" cy="4" rx="8" ry="3" fill="#F8FAFC" stroke="#334155" strokeWidth="0.9" />
              <ellipse cx="22" cy="38" rx="8" ry="3" fill="#F8FAFC" stroke="#334155" strokeWidth="0.9" />
            </g>
            {/* Aft Gun Turret #3 */}
            <g transform="translate(76, 50)">
              <circle cx="0" cy="0" r="13.5" fill="#64748B" stroke="#0F172A" strokeWidth="1.4" />
              <line x1="-8" y1="-4.5" x2="-34" y2="-4.5" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />
              <line x1="-8" y1="4.5" x2="-34" y2="4.5" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />
              <rect x="-10" y="-9" width="20" height="18" rx="5" fill={turretFill} stroke={turretStroke} strokeWidth="1.5" />
            </g>
          </g>
        )}

        {/* ==================== 3. CONTRE-TORPILLEUR (300 x 100) ==================== */}
        {shipId === 'cruiser' && (
          <g>
            {/* Sleek Frigate/Destroyer Hull */}
            <path
              d="M 12 28 C 46 21 180 20 232 25 C 262 29 282 40 293 50 C 282 60 262 71 232 75 C 180 80 46 79 12 72 C 7 60 7 40 12 28 Z"
              fill={`url(#hull-${uid})`}
              stroke="#0F172A"
              strokeWidth="2.2"
            />
            {/* Inner Steel Deck */}
            <path
              d="M 20 33 C 54 27 175 26 226 30 C 252 34 268 43 278 50 C 268 57 252 66 226 70 C 175 74 54 73 20 67 Z"
              fill={deckColor}
              stroke="#94A3B8"
              strokeOpacity="0.3"
              strokeWidth="1.2"
            />
            {/* Bow Gun Turret */}
            <g transform="translate(236, 50)">
              <circle cx="0" cy="0" r="10" fill="#475569" stroke="#0F172A" strokeWidth="1.2" />
              <line x1="6" y1="0" x2="27" y2="0" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />
              <rect x="-8" y="-7" width="15" height="14" rx="4" fill={turretFill} stroke={turretStroke} strokeWidth="1.4" />
            </g>
            {/* VLS Missile Silo Hatch Grid */}
            <rect x="188" y="39" width="24" height="22" rx="2" fill="#334155" stroke="#94A3B8" strokeWidth="1" />
            <line x1="196" y1="39" x2="196" y2="61" stroke="#0F172A" strokeWidth="1" />
            <line x1="204" y1="39" x2="204" y2="61" stroke="#0F172A" strokeWidth="1" />
            <line x1="188" y1="50" x2="212" y2="50" stroke="#0F172A" strokeWidth="1" />
            {/* Bridge Superstructure & Radar Mast */}
            <g transform="translate(96, 30)">
              <rect x="0" y="3" width="76" height="34" rx="6" fill="#64748B" stroke="#0F172A" strokeWidth="1.5" />
              <rect x="34" y="6" width="32" height="28" rx="4" fill="#CBD5E1" stroke="#1E293B" strokeWidth="1.2" />
              <circle cx="50" cy="20" r="5" fill="#F8FAFC" stroke="#334155" strokeWidth="1" />
              <rect x="10" y="12" width="16" height="16" rx="4" fill="#1E293B" stroke="#0F172A" strokeWidth="1" />
            </g>
            {/* Aft Helipad Deck ("H" Circle) */}
            <g transform="translate(50, 50)">
              <circle cx="0" cy="0" r="18" fill="#1E293B" stroke="#F8FAFC" strokeOpacity="0.65" strokeWidth="1.5" strokeDasharray="4 3" />
              <path d="M -5 -7 V 7 M 5 -7 V 7 M -5 0 H 5" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" strokeOpacity={sunk ? 0.3 : 0.85} />
            </g>
          </g>
        )}

        {/* ==================== 4. SOUS-MARIN (300 x 100) ==================== */}
        {shipId === 'submarine' && (
          <g>
            {/* Subtle Submerged Water Halo */}
            <ellipse cx="152" cy="50" rx="142" ry="30" fill="rgba(14, 165, 233, 0.16)" stroke="rgba(125, 211, 252, 0.28)" strokeWidth="1.2" />
            {/* Stern Cruciform Stabilizer Fins */}
            <path d="M 16 20 L 34 38 L 34 62 L 16 80 L 10 74 L 18 50 L 10 26 Z" fill="#334155" stroke="#020617" strokeWidth="1.6" />
            {/* Bow Diving Hydroplanes */}
            <polygon points="242,20 264,34 252,38 232,26" fill="#334155" stroke="#020617" strokeWidth="1.4" />
            <polygon points="242,80 264,66 252,62 232,74" fill="#334155" stroke="#020617" strokeWidth="1.4" />
            {/* Tear-Drop Cylindrical Stealth Hull */}
            <path
              d="M 18 46 C 32 32 105 24 215 24 C 266 24 290 37 292 50 C 290 63 266 76 215 76 C 105 76 32 68 18 54 Z"
              fill={`url(#sub-${uid})`}
              stroke="#64748B"
              strokeWidth="1.6"
            />
            {/* Dorsal Spine Specular Sheen & Hatch Seam Lines */}
            <line x1="48" y1="50" x2="274" y2="50" stroke="#94A3B8" strokeOpacity="0.28" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="215" y1="27" x2="215" y2="73" stroke="#020617" strokeWidth="1.2" strokeOpacity="0.7" />
            <line x1="100" y1="28" x2="100" y2="72" stroke="#020617" strokeWidth="1.2" strokeOpacity="0.7" />
            {/* Escape Hatches */}
            <circle cx="80" cy="50" r="5" fill="#334155" stroke="#94A3B8" strokeWidth="1" />
            <circle cx="242" cy="50" r="5.5" fill="#334155" stroke="#94A3B8" strokeWidth="1" />
            {/* Conning Tower / Sail + Fairwater Planes */}
            <g transform="translate(155, 50)">
              <rect x="-10" y="-22" width="16" height="44" rx="3" fill="#475569" stroke="#020617" strokeWidth="1.4" />
              <rect x="-24" y="-10" width="54" height="20" rx="10" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.5" />
              <circle cx="12" cy="0" r="4" fill="#64748B" stroke="#020617" strokeWidth="1" />
              <circle cx="-4" cy="0" r="2.6" fill="#38BDF8" />
            </g>
          </g>
        )}

        {/* ==================== 5. TORPILLEUR (200 x 100) ==================== */}
        {shipId === 'destroyer' && (
          <g>
            {/* Fast Corvette/Patrol Hull */}
            <path
              d="M 10 29 C 38 22 108 21 146 26 C 170 31 185 40 194 50 C 185 60 170 69 146 74 C 108 79 38 78 10 71 C 6 60 6 40 10 29 Z"
              fill={`url(#hull-${uid})`}
              stroke="#0F172A"
              strokeWidth="2.2"
            />
            <path
              d="M 18 34 C 46 28 106 27 140 31 C 160 35 173 43 181 50 C 173 57 160 65 140 69 C 106 73 46 72 18 66 Z"
              fill={deckColor}
            />
            {/* Fore Rapid Gun Mount */}
            <g transform="translate(144, 50)">
              <circle cx="0" cy="0" r="9.5" fill="#475569" stroke="#0F172A" strokeWidth="1.2" />
              <line x1="5" y1="0" x2="24" y2="0" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
              <rect x="-7" y="-6.5" width="13" height="13" rx="4" fill={turretFill} stroke={turretStroke} strokeWidth="1.4" />
            </g>
            {/* Compact Command Bridge */}
            <rect x="80" y="33" width="42" height="34" rx="6" fill="#CBD5E1" stroke="#0F172A" strokeWidth="1.5" />
            <rect x="92" y="39" width="22" height="22" rx="3" fill="#475569" />
            <circle cx="103" cy="50" r="4" fill="#F8FAFC" stroke="#1E293B" strokeWidth="1" />
            {/* Twin Torpedo Tubes Aft */}
            <g transform="translate(36, 36)">
              <rect x="0" y="0" width="32" height="9" rx="3" fill="#94A3B8" stroke="#0F172A" strokeWidth="1.2" />
              <rect x="0" y="19" width="32" height="9" rx="3" fill="#94A3B8" stroke="#0F172A" strokeWidth="1.2" />
            </g>
          </g>
        )}

        {/* Sunk / Charred Battle-Damage Overlay */}
        {sunk && (
          <g opacity="0.72">
            <circle cx={W * 0.34} cy="48" r="14" fill="#090D16" stroke="#EF4444" strokeWidth="1.5" strokeDasharray="4 3" />
            <circle cx={W * 0.68} cy="52" r="12" fill="#090D16" stroke="#F97316" strokeWidth="1.5" strokeDasharray="3 3" />
          </g>
        )}
      </g>
    </svg>
  );
};

/* =========================================================================
   7. SCULPTED 3D LUDO BOARD PAWN
   ========================================================================= */

export type LudoPawnColor = 'red' | 'blue' | 'green' | 'yellow';

const LUDO_PALETTE: Record<LudoPawnColor, { rim: string; mid: string; top: string; dark: string }> = {
  red: { rim: '#FDA4AF', mid: '#E11D48', top: '#FB7185', dark: '#881337' },
  blue: { rim: '#93C5FD', mid: '#2563EB', top: '#60A5FA', dark: '#1E3A8A' },
  green: { rim: '#6EE7B7', mid: '#059669', top: '#34D399', dark: '#064E3B' },
  yellow: { rim: '#FDE68A', mid: '#D97706', top: '#FBBF24', dark: '#78350F' },
};

export const LudoPawnSvg: React.FC<{
  color: LudoPawnColor;
  className?: string;
}> = ({ color, className = 'w-full h-full' }) => {
  const uid = useId().replace(/:/g, '');
  const p = LUDO_PALETTE[color];
  return (
    <svg viewBox="0 0 48 48" className={`${className} select-none drop-shadow-[0_3px_3px_rgba(0,0,0,0.65)]`} aria-hidden="true">
      <defs>
        <radialGradient id={`ludo-base-${uid}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={p.rim} />
          <stop offset="55%" stopColor={p.mid} />
          <stop offset="100%" stopColor={p.dark} />
        </radialGradient>
        <radialGradient id={`ludo-head-${uid}`} cx="35%" cy="28%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="28%" stopColor={p.rim} />
          <stop offset="72%" stopColor={p.mid} />
          <stop offset="100%" stopColor={p.dark} />
        </radialGradient>
      </defs>
      {/* Ground Shadow */}
      <ellipse cx="24" cy="30" rx="19" ry="15" fill="rgba(0,0,0,0.38)" />
      {/* Wide Molded Circular Base */}
      <circle cx="24" cy="24" r="19" fill={`url(#ludo-base-${uid})`} stroke="#FFFFFF" strokeWidth="2.2" />
      <circle cx="24" cy="24" r="14.5" fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth="1.5" />
      {/* Raised Collar Ring */}
      <circle cx="24" cy="22.5" r="11.5" fill={p.dark} />
      <circle cx="24" cy="21" r="10.5" fill={`url(#ludo-head-${uid})`} stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
      {/* Specular Gloss Spot */}
      <ellipse cx="20.5" cy="17.5" rx="3.8" ry="2.4" transform="rotate(-25 20.5 17.5)" fill="rgba(255,255,255,0.72)" />
    </svg>
  );
};

/* =========================================================================
   8. CLAY-COMPOSITE CASINO CHIP (Blackjack & Poker)
   ========================================================================= */

const CHIP_COLORS: Record<number, { base: string; edge: string; dark: string; text: string }> = {
  10: { base: '#2563EB', edge: '#F8FAFC', dark: '#1E3A8A', text: '#FFFFFF' },
  25: { base: '#059669', edge: '#FDE68A', dark: '#064E3B', text: '#FFFFFF' },
  50: { base: '#DC2626', edge: '#F8FAFC', dark: '#7F1D1D', text: '#FFFFFF' },
  100: { base: '#1E293B', edge: '#FBBF24', dark: '#020617', text: '#FDE68A' },
};

export const CasinoChipSvg: React.FC<{
  value: 10 | 25 | 50 | 100 | number;
  label?: string;
  className?: string;
}> = ({ value, label, className = 'w-11 h-11' }) => {
  const c = CHIP_COLORS[value] ?? CHIP_COLORS[100];
  return (
    <svg viewBox="0 0 64 64" className={`${className} select-none drop-shadow-[0_4px_5px_rgba(0,0,0,0.6)]`} aria-hidden="true">
      {/* Bottom 3D Thickness Lip */}
      <circle cx="32" cy="35" r="28" fill={c.dark} />
      {/* Outer Clay Rim */}
      <circle cx="32" cy="31" r="28" fill={c.base} stroke={c.dark} strokeWidth="1.5" />
      {/* 6 Authentic Edge Stripes */}
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <rect
          key={deg}
          x="29"
          y="3"
          width="6"
          height="7"
          rx="1"
          fill={c.edge}
          transform={`rotate(${deg} 32 31)`}
        />
      ))}
      {/* Dashed Inner Crown Ring */}
      <circle cx="32" cy="31" r="20" fill="none" stroke={c.edge} strokeOpacity="0.85" strokeWidth="2.2" strokeDasharray="4 4" />
      {/* Recessed Center Inlay */}
      <circle cx="32" cy="31" r="15.5" fill={c.dark} stroke={c.edge} strokeOpacity="0.5" strokeWidth="1" />
      <text
        x="32"
        y="35"
        textAnchor="middle"
        fill={c.text}
        fontSize={String(label ?? value).length >= 3 ? '12.5' : '15'}
        fontWeight="800"
        fontFamily="monospace"
      >
        {label ?? value}
      </text>
    </svg>
  );
};

