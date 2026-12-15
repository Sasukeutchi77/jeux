import React from 'react';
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

