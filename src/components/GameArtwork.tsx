import React from 'react';
import type { GameId } from '../types/games';

interface GameArtworkProps {
  id: GameId;
  className?: string;
}

export const GameArtwork: React.FC<GameArtworkProps> = ({ id, className = 'w-14 h-14' }) => {
  switch (id) {
    case 'checkers':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="chkWood" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6D3B22" />
              <stop offset="100%" stopColor="#2A140B" />
            </linearGradient>
            <linearGradient id="chkIvory" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id="chkRuby" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="100%" stopColor="#9F1239" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="56" height="56" rx="10" fill="url(#chkWood)" stroke="#92400E" strokeOpacity="0.5" strokeWidth="1.5" />
          <rect x="9" y="9" width="23" height="23" rx="2" fill="#3B2316" />
          <rect x="32" y="32" width="23" height="23" rx="2" fill="#3B2316" />
          <rect x="32" y="9" width="23" height="23" rx="2" fill="#E8D8BE" />
          <rect x="9" y="32" width="23" height="23" rx="2" fill="#E8D8BE" />
          <circle cx="20.5" cy="22" r="8.5" fill="rgba(0,0,0,0.45)" />
          <circle cx="20.5" cy="20.5" r="8.5" fill="url(#chkIvory)" stroke="#FEF3C7" strokeWidth="1.2" />
          <circle cx="20.5" cy="20.5" r="5.2" stroke="#92400E" strokeOpacity="0.45" strokeWidth="1.2" />
          <circle cx="43.5" cy="45" r="8.5" fill="rgba(0,0,0,0.45)" />
          <circle cx="43.5" cy="43.5" r="8.5" fill="url(#chkRuby)" stroke="#FECDD3" strokeWidth="1.2" />
          <circle cx="43.5" cy="43.5" r="5.2" stroke="#4C0519" strokeOpacity="0.5" strokeWidth="1.2" />
        </svg>
      );
    case 'uno':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="7" y="13" width="27" height="39" rx="6" transform="rotate(-14 7 13)" fill="#2563EB" stroke="#FFFFFF" strokeWidth="2.2" />
          <rect x="19" y="9" width="27" height="39" rx="6" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2.2" />
          <rect x="30" y="12" width="27" height="39" rx="6" transform="rotate(11 30 12)" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2.2" />
          <ellipse cx="42" cy="31" rx="9" ry="13.5" transform="rotate(22 42 31)" fill="#FFFFFF" fillOpacity="0.22" stroke="#FFFFFF" strokeWidth="1.4" />
          <text x="35.5" y="36" fill="#FFFFFF" fontSize="13" fontWeight="900" fontFamily="Outfit, sans-serif">+2</text>
        </svg>
      );
    case 'chess':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="chsBoard" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1E5C45" />
              <stop offset="100%" stopColor="#0C2E21" />
            </linearGradient>
            <linearGradient id="chsIvory" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFDF7" />
              <stop offset="100%" stopColor="#D6C6A5" />
            </linearGradient>
          </defs>
          <rect x="6" y="6" width="52" height="52" rx="11" fill="url(#chsBoard)" stroke="#34D399" strokeOpacity="0.35" strokeWidth="1.5" />
          <rect x="12" y="12" width="20" height="20" fill="#FFFFFF" fillOpacity="0.06" />
          <rect x="32" y="32" width="20" height="20" fill="#FFFFFF" fillOpacity="0.06" />
          <path
            d="M21 49H43V45H21V49ZM23.5 43H40.5L38.5 31C38.5 25 42 20 39 14.5C37 11.5 33 11 29.5 13L28 9.5L24.5 13C20.5 15.5 17.5 19.5 17 24.5C16.5 27 18.5 28.5 21 28L26.5 26.5L23.5 43Z"
            fill="url(#chsIvory)"
            stroke="#5C4B32"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="18.5" r="1.4" fill="#5C4B32" />
        </svg>
      );
    case 'connect4':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="c4Rack" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
          </defs>
          <rect x="6" y="10" width="52" height="44" rx="9" fill="url(#c4Rack)" stroke="#93C5FD" strokeOpacity="0.45" strokeWidth="1.8" />
          <circle cx="17" cy="23" r="6" fill="#09111E" />
          <circle cx="32" cy="23" r="6" fill="#FACC15" stroke="#FEF08A" strokeWidth="1" />
          <circle cx="47" cy="23" r="6" fill="#09111E" />
          <circle cx="17" cy="40" r="6" fill="#EF4444" stroke="#FCA5A5" strokeWidth="1" />
          <circle cx="32" cy="40" r="6" fill="#EF4444" stroke="#FCA5A5" strokeWidth="1" />
          <circle cx="47" cy="40" r="6" fill="#FACC15" stroke="#FEF08A" strokeWidth="1" />
          <path d="M10 54 L6 58 H14 Z" fill="#1D4ED8" />
          <path d="M54 54 L58 58 H50 Z" fill="#1D4ED8" />
        </svg>
      );
    case 'othello':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#065F46" stroke="#34D399" strokeOpacity="0.4" strokeWidth="2" />
          <line x1="32" y1="8" x2="32" y2="56" stroke="#047857" strokeWidth="2" />
          <line x1="8" y1="32" x2="56" y2="32" stroke="#047857" strokeWidth="2" />
          <circle cx="20" cy="20" r="8.2" fill="#FFFDF7" stroke="#CBD5E1" strokeWidth="1.2" />
          <circle cx="44" cy="20" r="8.2" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />
          <circle cx="20" cy="44" r="8.2" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />
          <circle cx="44" cy="44" r="8.2" fill="#FFFDF7" stroke="#CBD5E1" strokeWidth="1.2" />
        </svg>
      );
    case 'battleship':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#082F49" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.8" />
          <circle cx="32" cy="32" r="20" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1.4" />
          <circle cx="32" cy="32" r="11" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="1.4" />
          <line x1="32" y1="9" x2="32" y2="55" stroke="#38BDF8" strokeOpacity="0.3" strokeWidth="1.2" />
          <line x1="9" y1="32" x2="55" y2="32" stroke="#38BDF8" strokeOpacity="0.3" strokeWidth="1.2" />
          <path d="M18 35 H46 L42 41 H21 Z" fill="#94A3B8" stroke="#E2E8F0" strokeWidth="1" />
          <circle cx="40" cy="22" r="4.5" fill="#EF4444" stroke="#FEF08A" strokeWidth="1.2" />
          <circle cx="21" cy="24" r="3" fill="#38BDF8" fillOpacity="0.55" />
        </svg>
      );
    case 'domino':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="17" y="7" width="30" height="50" rx="7" fill="#FAF6EC" stroke="#C7B99D" strokeWidth="2" />
          <line x1="21" y1="32" x2="43" y2="32" stroke="#475569" strokeWidth="2" />
          <circle cx="32" cy="32" r="2.6" fill="#F59E0B" stroke="#78350F" strokeWidth="0.8" />
          <circle cx="25" cy="15" r="2.7" fill="#0F172A" />
          <circle cx="39" cy="24" r="2.7" fill="#0F172A" />
          <circle cx="25" cy="40" r="2.7" fill="#B45309" />
          <circle cx="39" cy="40" r="2.7" fill="#B45309" />
          <circle cx="25" cy="49" r="2.7" fill="#B45309" />
          <circle cx="39" cy="49" r="2.7" fill="#B45309" />
        </svg>
      );
    case 'yams':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="8" y="20" width="26" height="26" rx="6" transform="rotate(-11 8 20)" fill="#FAF6EC" stroke="#C7B99D" strokeWidth="1.5" />
          <rect x="29" y="14" width="27" height="27" rx="6" transform="rotate(8 29 14)" fill="#DC2626" stroke="#FCA5A5" strokeWidth="1.5" />
          <circle cx="19" cy="28" r="2.4" fill="#0F172A" />
          <circle cx="26" cy="35" r="2.4" fill="#0F172A" />
          <circle cx="38" cy="22" r="2.3" fill="#FFFFFF" />
          <circle cx="47" cy="23" r="2.3" fill="#FFFFFF" />
          <circle cx="42" cy="29" r="2.3" fill="#FFFFFF" />
          <circle cx="37" cy="35" r="2.3" fill="#FFFFFF" />
          <circle cx="46" cy="36" r="2.3" fill="#FFFFFF" />
        </svg>
      );
    case '2048':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
          <rect x="11" y="11" width="19" height="19" rx="5" fill="#F59E0B" />
          <rect x="34" y="11" width="19" height="19" rx="5" fill="#EA580C" />
          <rect x="11" y="34" width="19" height="19" rx="5" fill="#FDE68A" />
          <rect x="34" y="34" width="19" height="19" rx="5" fill="#10B981" />
          <text x="14.5" y="24" fill="#0F172A" fontSize="9.5" fontWeight="900" fontFamily="Outfit, sans-serif">20</text>
          <text x="37" y="47" fill="#FFFFFF" fontSize="9.5" fontWeight="900" fontFamily="Outfit, sans-serif">48</text>
        </svg>
      );
    case 'minesweeper':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#334155" stroke="#94A3B8" strokeOpacity="0.4" strokeWidth="2" />
          <line x1="25" y1="49" x2="25" y2="15" stroke="#F8FAFC" strokeWidth="3" strokeLinecap="round" />
          <path d="M26 16L46 23.5L26 31V16Z" fill="#EF4444" />
          <rect x="17" y="47" width="18" height="4.5" rx="2" fill="#94A3B8" />
          <circle cx="45" cy="45" r="5" fill="#0F172A" stroke="#64748B" strokeWidth="1.5" />
        </svg>
      );
    case 'memory':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="9" y="12" width="23" height="33" rx="6" fill="#4C1D95" stroke="#FDE68A" strokeOpacity="0.65" strokeWidth="1.8" />
          <circle cx="20.5" cy="28.5" r="5.5" stroke="#FDE68A" strokeOpacity="0.65" strokeWidth="1.4" />
          <rect x="31" y="19" width="24" height="34" rx="6" fill="#FAF6EC" stroke="#C4B5FD" strokeWidth="2" />
          <polygon points="43,27 46,33 52,34 47.5,38.5 48.5,45 43,41.8 37.5,45 38.5,38.5 34,34 40,33" fill="#7C3AED" />
        </svg>
      );
    case 'snake':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#063B2D" stroke="#10B981" strokeOpacity="0.4" strokeWidth="1.8" />
          <path
            d="M15 43H33C38 43 40 39 40 35V28C40 24 43 21 47 21H48"
            stroke="#10B981"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <circle cx="19" cy="21" r="5" fill="#EF4444" stroke="#FCA5A5" strokeWidth="1" />
          <circle cx="48" cy="19.5" r="1.5" fill="#FFFFFF" />
          <circle cx="48.5" cy="19.5" r="0.8" fill="#0F172A" />
        </svg>
      );
    case 'ludo':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#F5EEDC" stroke="#78350F" strokeWidth="2.5" />
          <rect x="10" y="10" width="19" height="19" rx="4" fill="#EF4444" />
          <rect x="35" y="10" width="19" height="19" rx="4" fill="#10B981" />
          <rect x="10" y="35" width="19" height="19" rx="4" fill="#3B82F6" />
          <rect x="35" y="35" width="19" height="19" rx="4" fill="#F59E0B" />
          <polygon points="32,23 41,32 32,41 23,32" fill="#0F172A" />
          <circle cx="32" cy="32" r="3.5" fill="#FDE68A" />
        </svg>
      );
    case 'awale':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="5" y="15" width="54" height="34" rx="14" fill="#6E3414" stroke="#D97706" strokeOpacity="0.55" strokeWidth="2" />
          {[18, 32, 46].map((cx) => (
            <React.Fragment key={cx}>
              <circle cx={cx} cy="24.5" r="5.5" fill="#2B1105" stroke="#92400E" strokeWidth="0.8" />
              <circle cx={cx} cy="39.5" r="5.5" fill="#2B1105" stroke="#92400E" strokeWidth="0.8" />
            </React.Fragment>
          ))}
          <circle cx="16.5" cy="24" r="2.2" fill="#C4B578" />
          <circle cx="19.8" cy="25.5" r="2.1" fill="#A39252" />
          <circle cx="31.5" cy="39" r="2.2" fill="#C4B578" />
          <circle cx="45" cy="24.5" r="2.2" fill="#D9C884" />
        </svg>
      );
    case 'motus':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#131C2E" stroke="#475569" strokeWidth="1.8" />
          <rect x="11" y="15" width="12" height="14" rx="3.5" fill="#10B981" stroke="#6EE7B7" strokeWidth="1" />
          <rect x="26" y="15" width="12" height="14" rx="3.5" fill="#F59E0B" stroke="#FDE68A" strokeWidth="1" />
          <rect x="41" y="15" width="12" height="14" rx="3.5" fill="#334155" />
          <rect x="11" y="34" width="12" height="14" rx="3.5" fill="#10B981" stroke="#6EE7B7" strokeWidth="1" />
          <rect x="26" y="34" width="12" height="14" rx="3.5" fill="#10B981" stroke="#6EE7B7" strokeWidth="1" />
          <rect x="41" y="34" width="12" height="14" rx="3.5" fill="#10B981" stroke="#6EE7B7" strokeWidth="1" />
        </svg>
      );
    case 'breakout':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#09111E" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.8" />
          <rect x="12" y="14" width="11.5" height="5.5" rx="2" fill="#EF4444" />
          <rect x="26" y="14" width="12" height="5.5" rx="2" fill="#F59E0B" />
          <rect x="40.5" y="14" width="11.5" height="5.5" rx="2" fill="#10B981" />
          <rect x="12" y="22" width="11.5" height="5.5" rx="2" fill="#3B82F6" />
          <rect x="40.5" y="22" width="11.5" height="5.5" rx="2" fill="#8B5CF6" />
          <circle cx="32" cy="36" r="4.5" fill="#FDE68A" />
          <rect x="19" y="47" width="26" height="5.5" rx="2.75" fill="#E2E8F0" />
        </svg>
      );
    case 'tictactoe':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0F172A" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="1.8" />
          <line x1="24" y1="12" x2="24" y2="52" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="40" y1="12" x2="40" y2="52" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="12" y1="24" x2="52" y2="24" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="12" y1="40" x2="52" y2="40" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M13 13L21 21M21 13L13 21" stroke="#38BDF8" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="32" cy="32" r="5" stroke="#F59E0B" strokeWidth="3.2" />
          <path d="M43 43L51 51M51 43L43 51" stroke="#38BDF8" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'gomoku':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#C99855" stroke="#78350F" strokeWidth="2" />
          <line x1="14" y1="22" x2="50" y2="22" stroke="#5C3A16" strokeWidth="1.2" />
          <line x1="14" y1="32" x2="50" y2="32" stroke="#5C3A16" strokeWidth="1.2" />
          <line x1="14" y1="42" x2="50" y2="42" stroke="#5C3A16" strokeWidth="1.2" />
          <line x1="22" y1="14" x2="22" y2="50" stroke="#5C3A16" strokeWidth="1.2" />
          <line x1="32" y1="14" x2="32" y2="50" stroke="#5C3A16" strokeWidth="1.2" />
          <line x1="42" y1="14" x2="42" y2="50" stroke="#5C3A16" strokeWidth="1.2" />
          <circle cx="22" cy="22" r="6" fill="#0F172A" />
          <circle cx="32" cy="32" r="6" fill="#0F172A" />
          <circle cx="42" cy="42" r="6" fill="#0F172A" />
          <circle cx="42" cy="22" r="6" fill="#FFFDF7" stroke="#94A3B8" strokeWidth="1" />
          <circle cx="22" cy="42" r="6" fill="#FFFDF7" stroke="#94A3B8" strokeWidth="1" />
        </svg>
      );
    case 'dotsboxes':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0F172A" stroke="#EC4899" strokeOpacity="0.45" strokeWidth="1.8" />
          <rect x="18" y="18" width="28" height="28" fill="#EC4899" fillOpacity="0.22" stroke="#EC4899" strokeWidth="3.5" />
          <circle cx="18" cy="18" r="4" fill="#FDE68A" />
          <circle cx="46" cy="18" r="4" fill="#FDE68A" />
          <circle cx="18" cy="46" r="4" fill="#FDE68A" />
          <circle cx="46" cy="46" r="4" fill="#FDE68A" />
        </svg>
      );
    case 'nim':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0F5132" stroke="#D97706" strokeOpacity="0.55" strokeWidth="2" />
          {[18, 27, 36, 45].map((cx) => (
            <React.Fragment key={cx}>
              <rect x={cx - 2} y="20" width="4" height="30" rx="1.5" fill="#E6C58D" />
              <circle cx={cx} cy="17.5" r="3.5" fill="#EF4444" />
            </React.Fragment>
          ))}
        </svg>
      );
    case 'chomp':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#1F120C" stroke="#B45309" strokeOpacity="0.5" strokeWidth="1.8" />
          <rect x="12" y="12" width="12" height="12" rx="2.5" fill="#DC2626" stroke="#FCA5A5" strokeWidth="1" />
          <rect x="26" y="12" width="12" height="12" rx="2.5" fill="#5C321C" />
          <rect x="40" y="12" width="12" height="12" rx="2.5" fill="#5C321C" />
          <rect x="12" y="26" width="12" height="12" rx="2.5" fill="#5C321C" />
          <rect x="26" y="26" width="12" height="12" rx="2.5" fill="#5C321C" />
          <rect x="12" y="40" width="12" height="12" rx="2.5" fill="#5C321C" />
        </svg>
      );
    case 'blackjack':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0F5132" stroke="#34D399" strokeOpacity="0.45" strokeWidth="1.8" />
          <rect x="13" y="15" width="23" height="33" rx="4.5" transform="rotate(-10 13 15)" fill="#FAF6EC" stroke="#C7B99D" strokeWidth="1.5" />
          <rect x="27" y="14" width="24" height="34" rx="4.5" transform="rotate(8 27 14)" fill="#FFFFFF" stroke="#C7B99D" strokeWidth="1.5" />
          <text x="33" y="34" fill="#0F172A" fontSize="14" fontWeight="900" fontFamily="Outfit, sans-serif">21</text>
          <text x="16" y="29" fill="#DC2626" fontSize="11" fontWeight="900">♥</text>
        </svg>
      );
    case 'solitaire':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0F5132" stroke="#34D399" strokeOpacity="0.4" strokeWidth="1.8" />
          <rect x="13" y="11" width="20" height="28" rx="4" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.5" />
          <rect x="22" y="18" width="20" height="28" rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
          <rect x="31" y="25" width="20" height="28" rx="4" fill="#FAF6EC" stroke="#C7B99D" strokeWidth="1.5" />
          <text x="36" y="44" fill="#0F172A" fontSize="14" fontWeight="900">♠</text>
        </svg>
      );
    case 'warcard':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0F172A" stroke="#EF4444" strokeOpacity="0.45" strokeWidth="1.8" />
          <rect x="11" y="17" width="21" height="30" rx="4" transform="rotate(-12 11 17)" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
          <rect x="31" y="14" width="21" height="30" rx="4" transform="rotate(12 31 14)" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
          <text x="15" y="34" fill="#DC2626" fontSize="12" fontWeight="900">R</text>
          <text x="39" y="34" fill="#0F172A" fontSize="12" fontWeight="900">A</text>
        </svg>
      );
    case 'rps':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#1E1B4B" stroke="#8B5CF6" strokeOpacity="0.45" strokeWidth="1.8" />
          <circle cx="22" cy="23" r="8" fill="#CBD5E1" />
          <rect x="35" y="15" width="14" height="17" rx="3" fill="#10B981" />
          <circle cx="27" cy="44" r="4" fill="#F59E0B" />
          <circle cx="37" cy="44" r="4" fill="#F59E0B" />
          <line x1="29" y1="41" x2="36" y2="31" stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="35" y1="41" x2="28" y2="31" stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'dice421':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0F5132" stroke="#F59E0B" strokeOpacity="0.5" strokeWidth="1.8" />
          <rect x="11" y="13" width="18" height="18" rx="4" fill="#FAF6EC" />
          <rect x="35" y="13" width="18" height="18" rx="4" fill="#FAF6EC" />
          <rect x="23" y="34" width="18" height="18" rx="4" fill="#FAF6EC" />
          <text x="16" y="26" fill="#0F172A" fontSize="11" fontWeight="900">4</text>
          <text x="40" y="26" fill="#0F172A" fontSize="11" fontWeight="900">2</text>
          <text x="28" y="47" fill="#DC2626" fontSize="11" fontWeight="900">1</text>
        </svg>
      );
    case 'sudoku':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#131C2E" stroke="#3B82F6" strokeOpacity="0.45" strokeWidth="1.8" />
          <line x1="24" y1="10" x2="24" y2="54" stroke="#F59E0B" strokeOpacity="0.65" strokeWidth="1.8" />
          <line x1="40" y1="10" x2="40" y2="54" stroke="#F59E0B" strokeOpacity="0.65" strokeWidth="1.8" />
          <line x1="10" y1="24" x2="54" y2="24" stroke="#F59E0B" strokeOpacity="0.65" strokeWidth="1.8" />
          <line x1="10" y1="40" x2="54" y2="40" stroke="#F59E0B" strokeOpacity="0.65" strokeWidth="1.8" />
          <text x="14" y="21" fill="#93C5FD" fontSize="10" fontWeight="800">9</text>
          <text x="29" y="36" fill="#FDE68A" fontSize="10" fontWeight="800">5</text>
          <text x="44" y="50" fill="#93C5FD" fontSize="10" fontWeight="800">3</text>
        </svg>
      );
    case 'mastermind':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#1E293B" stroke="#EC4899" strokeOpacity="0.45" strokeWidth="1.8" />
          <circle cx="17" cy="24" r="5" fill="#EF4444" />
          <circle cx="29" cy="24" r="5" fill="#3B82F6" />
          <circle cx="41" cy="24" r="5" fill="#FACC15" />
          <circle cx="17" cy="40" r="5" fill="#10B981" />
          <circle cx="29" cy="40" r="5" fill="#A855F7" />
          <circle cx="41" cy="40" r="5" fill="#FAF6EC" />
          <circle cx="50" cy="21" r="2.2" fill="#EF4444" />
          <circle cx="50" cy="27" r="2.2" fill="#FFFFFF" />
        </svg>
      );
    case 'fifteen':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#4A2511" stroke="#D97706" strokeWidth="2" />
          <rect x="12" y="12" width="18" height="18" rx="4" fill="#F5EBD8" />
          <rect x="34" y="12" width="18" height="18" rx="4" fill="#F5EBD8" />
          <rect x="12" y="34" width="18" height="18" rx="4" fill="#F59E0B" />
          <text x="18" y="25" fill="#3B210E" fontSize="11" fontWeight="900">1</text>
          <text x="40" y="25" fill="#3B210E" fontSize="11" fontWeight="900">2</text>
          <text x="15" y="47" fill="#0F172A" fontSize="10" fontWeight="900">15</text>
        </svg>
      );
    case 'simon':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="26" fill="#0F172A" stroke="#475569" strokeWidth="2.5" />
          <path d="M32 10 A22 22 0 0 0 10 32 H26 A6 6 0 0 1 32 26 Z" fill="#10B981" />
          <path d="M32 10 A22 22 0 0 1 54 32 H38 A6 6 0 0 0 32 26 Z" fill="#EF4444" />
          <path d="M10 32 A22 22 0 0 0 32 54 V38 A6 6 0 0 1 26 32 Z" fill="#FACC15" />
          <path d="M54 32 A22 22 0 0 1 32 54 V38 A6 6 0 0 0 38 32 Z" fill="#3B82F6" />
          <circle cx="32" cy="32" r="8" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.5" />
        </svg>
      );
    case 'hangman':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0F1B18" stroke="#F59E0B" strokeOpacity="0.45" strokeWidth="1.8" />
          <path d="M15 50 H35 M22 50 V15 H42 V22" stroke="#D6C6A5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="42" cy="27" r="4.5" stroke="#F8FAFC" strokeWidth="2.2" />
          <path d="M42 32 V42 M42 35 L36 39 M42 35 L48 39" stroke="#F8FAFC" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'tetris':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#070E1A" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.8" />
          <rect x="26" y="14" width="11" height="11" rx="2" fill="#A855F7" />
          <rect x="15" y="25" width="11" height="11" rx="2" fill="#A855F7" />
          <rect x="26" y="25" width="11" height="11" rx="2" fill="#A855F7" />
          <rect x="37" y="25" width="11" height="11" rx="2" fill="#A855F7" />
          <rect x="15" y="40" width="11" height="11" rx="2" fill="#38BDF8" />
          <rect x="26" y="40" width="11" height="11" rx="2" fill="#FACC15" />
          <rect x="37" y="40" width="11" height="11" rx="2" fill="#10B981" />
        </svg>
      );
    case 'pong':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#07101F" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.8" />
          <line x1="32" y1="12" x2="32" y2="52" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="4 4" />
          <rect x="13" y="20" width="5" height="22" rx="2.5" fill="#38BDF8" />
          <rect x="46" y="24" width="5" height="22" rx="2.5" fill="#F59E0B" />
          <circle cx="32" cy="30" r="4.5" fill="#FFFFFF" />
        </svg>
      );
    case 'flappy':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0C2442" stroke="#FACC15" strokeOpacity="0.45" strokeWidth="1.8" />
          <rect x="40" y="8" width="11" height="18" fill="#10B981" />
          <rect x="40" y="40" width="11" height="16" fill="#10B981" />
          <circle cx="24" cy="32" r="8.5" fill="#FACC15" />
          <circle cx="28" cy="29" r="2.5" fill="#FFFFFF" />
          <circle cx="29" cy="29" r="1.2" fill="#0F172A" />
          <polygon points="32,31 38,33 32,35" fill="#F97316" />
        </svg>
      );
    case 'whackamole':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0F5132" stroke="#F97316" strokeOpacity="0.45" strokeWidth="1.8" />
          <ellipse cx="32" cy="46" rx="18" ry="6" fill="#2B1408" stroke="#854D0E" strokeWidth="2" />
          <path d="M21 44 V31 A11 11 0 0 1 43 31 V44 Z" fill="#A16207" stroke="#FDE68A" strokeWidth="1.4" />
          <circle cx="27.5" cy="30" r="2" fill="#0F172A" />
          <circle cx="36.5" cy="30" r="2" fill="#0F172A" />
          <ellipse cx="32" cy="35" rx="3.5" ry="2.2" fill="#FB7185" />
        </svg>
      );
    case 'spaceshooter':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#040814" stroke="#8B5CF6" strokeOpacity="0.5" strokeWidth="1.8" />
          <circle cx="20" cy="19" r="6.5" fill="#D97706" />
          <circle cx="44" cy="23" r="4.5" fill="#94A3B8" />
          <line x1="32" y1="24" x2="32" y2="33" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="32,35 44,50 32,46 20,50" fill="#E2E8F0" />
          <circle cx="32" cy="43" r="2.5" fill="#38BDF8" />
        </svg>
      );
    case 'quoridor':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#432312" stroke="#D97706" strokeOpacity="0.6" strokeWidth="1.8" />
          <rect x="13" y="13" width="16" height="16" rx="3" fill="#78482B" />
          <rect x="35" y="13" width="16" height="16" rx="3" fill="#78482B" />
          <rect x="13" y="35" width="16" height="16" rx="3" fill="#78482B" />
          <rect x="35" y="35" width="16" height="16" rx="3" fill="#78482B" />
          <rect x="12" y="30" width="24" height="4" rx="2" fill="#F59E0B" />
          <rect x="30" y="14" width="4" height="24" rx="2" fill="#F59E0B" />
          <circle cx="21" cy="43" r="5" fill="#FFFDF7" />
          <circle cx="43" cy="21" r="5" fill="#E11D48" />
        </svg>
      );
    case 'backgammon':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#1D3B2C" stroke="#B45309" strokeWidth="2.5" />
          <polygon points="12,10 22,10 17,31" fill="#D7C3A3" />
          <polygon points="22,10 32,10 27,31" fill="#6B2D24" />
          <polygon points="36,54 46,54 41,33" fill="#D7C3A3" />
          <polygon points="46,54 56,54 51,33" fill="#6B2D24" />
          <circle cx="17" cy="17" r="4" fill="#FFFDF7" stroke="#78350F" strokeWidth="1" />
          <circle cx="41" cy="47" r="4" fill="#E11D48" stroke="#FECDD3" strokeWidth="1" />
          <rect x="30" y="8" width="4" height="48" fill="#4A2511" />
        </svg>
      );
    case 'hex':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#1E140E" stroke="#F59E0B" strokeOpacity="0.45" strokeWidth="1.8" />
          <polygon points="24,14 31,18 31,26 24,30 17,26 17,18" fill="#E11D48" stroke="#FECDD3" strokeWidth="1.2" />
          <polygon points="39,14 46,18 46,26 39,30 32,26 32,18" fill="#0284C7" stroke="#BAE6FD" strokeWidth="1.2" />
          <polygon points="31.5,27 38.5,31 38.5,39 31.5,43 24.5,39 24.5,31" fill="#E11D48" stroke="#FECDD3" strokeWidth="1.2" />
          <polygon points="46.5,27 53.5,31 53.5,39 46.5,43 39.5,39 39.5,31" fill="#E8D8BC" stroke="#78350F" strokeWidth="1.2" />
          <polygon points="24,40 31,44 31,52 24,56 17,52 17,44" fill="#0284C7" stroke="#BAE6FD" strokeWidth="1.2" />
        </svg>
      );
    case 'poker':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0F5132" stroke="#10B981" strokeOpacity="0.5" strokeWidth="1.8" />
          <rect x="13" y="15" width="21" height="30" rx="4" transform="rotate(-10 13 15)" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
          <rect x="29" y="14" width="21" height="30" rx="4" transform="rotate(9 29 14)" fill="#FAF6EC" stroke="#C7B99D" strokeWidth="1.2" />
          <text x="17" y="30" fill="#0F172A" fontSize="12" fontWeight="900">A♠</text>
          <text x="34" y="31" fill="#DC2626" fontSize="12" fontWeight="900">A♥</text>
          <circle cx="44" cy="46" r="8" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="2" strokeDasharray="3 2" />
        </svg>
      );
    case 'hearts':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0F5132" stroke="#EC4899" strokeOpacity="0.5" strokeWidth="1.8" />
          <rect x="15" y="14" width="22" height="32" rx="4.5" transform="rotate(-8 15 14)" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
          <rect x="27" y="16" width="22" height="32" rx="4.5" transform="rotate(8 27 16)" fill="#FAF6EC" stroke="#C7B99D" strokeWidth="1.4" />
          <text x="18" y="33" fill="#DC2626" fontSize="14" fontWeight="900">♥</text>
          <text x="33" y="36" fill="#0F172A" fontSize="13" fontWeight="900">D♠</text>
        </svg>
      );
    case 'bluff':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#1E1B2E" stroke="#F43F5E" strokeOpacity="0.5" strokeWidth="1.8" />
          <rect x="13" y="16" width="21" height="30" rx="4" transform="rotate(-12 13 16)" fill="#881337" stroke="#FDE68A" strokeWidth="1.4" />
          <rect x="29" y="14" width="21" height="30" rx="4" transform="rotate(10 29 14)" fill="#FAF6EC" stroke="#CBD5E1" strokeWidth="1.4" />
          <text x="36" y="34" fill="#F43F5E" fontSize="15" fontWeight="900" fontFamily="Outfit, sans-serif">?!</text>
        </svg>
      );
    case 'petitbac':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#141D2F" stroke="#F59E0B" strokeOpacity="0.5" strokeWidth="1.8" />
          <rect x="12" y="12" width="22" height="22" rx="5" fill="#F59E0B" />
          <text x="17" y="28" fill="#0F172A" fontSize="15" fontWeight="900" fontFamily="Outfit, sans-serif">A</text>
          <line x1="38" y1="17" x2="52" y2="17" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
          <line x1="38" y1="26" x2="50" y2="26" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
          <line x1="14" y1="42" x2="50" y2="42" stroke="#10B981" strokeWidth="3" strokeLinecap="round" />
          <line x1="14" y1="50" x2="42" y2="50" stroke="#64748B" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'quiz':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#1E1B4B" stroke="#818CF8" strokeOpacity="0.55" strokeWidth="1.8" />
          <circle cx="32" cy="27" r="14" fill="#4F46E5" stroke="#C7D2FE" strokeWidth="1.8" />
          <text x="27" y="33" fill="#FFFFFF" fontSize="18" fontWeight="900" fontFamily="Outfit, sans-serif">?</text>
          <rect x="14" y="46" width="16" height="6" rx="3" fill="#10B981" />
          <rect x="34" y="46" width="16" height="6" rx="3" fill="#F59E0B" />
        </svg>
      );
    case 'billiards':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#0B3D26" stroke="#7C4724" strokeWidth="3" />
          <circle cx="14" cy="14" r="4" fill="#070B12" />
          <circle cx="50" cy="14" r="4" fill="#070B12" />
          <circle cx="36" cy="28" r="8.5" fill="#0F172A" />
          <circle cx="36" cy="28" r="4" fill="#FFFFFF" />
          <text x="33.8" y="30.5" fill="#0F172A" fontSize="6.5" fontWeight="900">8</text>
          <circle cx="21" cy="43" r="6.5" fill="#FFFDF7" />
          <line x1="12" y1="52" x2="17" y2="47" stroke="#E6C28A" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'airhockey':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#091526" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="2" />
          <line x1="8" y1="32" x2="56" y2="32" stroke="#38BDF8" strokeOpacity="0.3" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="9" stroke="#38BDF8" strokeOpacity="0.3" strokeWidth="1.5" />
          <circle cx="21" cy="45" r="7" fill="#0284C7" stroke="#BAE6FD" strokeWidth="1.8" />
          <circle cx="43" cy="19" r="7" fill="#E11D48" stroke="#FECDD3" strokeWidth="1.8" />
          <circle cx="32" cy="32" r="4.5" fill="#FACC15" />
        </svg>
      );
    case 'coupletruth':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#2A1020" stroke="#FB7185" strokeOpacity="0.55" strokeWidth="1.8" />
          <rect x="13" y="16" width="21" height="30" rx="4" transform="rotate(-10 13 16)" fill="#4F46E5" stroke="#C7D2FE" strokeWidth="1.4" />
          <rect x="29" y="14" width="21" height="30" rx="4" transform="rotate(10 29 14)" fill="#E11D48" stroke="#FECDD3" strokeWidth="1.4" />
          <path d="M39 27 C39 24.5 35.5 24 34 26 C32.5 24 29 24.5 29 27 C29 30.5 34 34.5 34 34.5 C34 34.5 39 30.5 39 27 Z" fill="#FFFFFF" />
        </svg>
      );
    case 'couplesync':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#240E21" stroke="#EC4899" strokeOpacity="0.55" strokeWidth="1.8" />
          <circle cx="25" cy="32" r="11" fill="#E11D48" fillOpacity="0.75" stroke="#FECDD3" strokeWidth="1.4" />
          <circle cx="39" cy="32" r="11" fill="#F59E0B" fillOpacity="0.7" stroke="#FEF08A" strokeWidth="1.4" />
          <path d="M32 28 C32 26.5 29.8 26 29 27.2 C28.2 26 26 26.5 26 28 C26 30.5 29 33 29 33 C29 33 32 30.5 32 28 Z" fill="#FFFFFF" transform="translate(3 2)" />
        </svg>
      );
    case 'couplewho':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#291224" stroke="#FB7185" strokeOpacity="0.5" strokeWidth="1.8" />
          <circle cx="22" cy="25" r="7" fill="#FB7185" />
          <circle cx="42" cy="25" r="7" fill="#F59E0B" />
          <path d="M13 47 C13 39 31 39 31 47" fill="#FB7185" fillOpacity="0.85" />
          <path d="M33 47 C33 39 51 39 51 47" fill="#F59E0B" fillOpacity="0.85" />
          <text x="28.5" y="21" fill="#FFFFFF" fontSize="11" fontWeight="900">?</text>
        </svg>
      );
    case 'lovetrail':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="11" fill="#2A0F1D" stroke="#F43F5E" strokeOpacity="0.55" strokeWidth="1.8" />
          <path d="M16 46 H48 V32 H16 V18 H44" stroke="#FB7185" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16" cy="46" r="4.5" fill="#F43F5E" />
          <circle cx="28" cy="32" r="4.5" fill="#F59E0B" />
          <path d="M49 17 C49 14.5 45.5 14 44 16 C42.5 14 39 14.5 39 17 C39 20.5 44 24.5 44 24.5 C44 24.5 49 20.5 49 17 Z" fill="#FDE68A" />
        </svg>
      );
  }
};
