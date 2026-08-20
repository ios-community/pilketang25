'use client';

import type React from 'react';

export interface RetroButtonProps {
  text: string;
  colorClass: string;
  onClick?: () => void;
  className?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export const RetroButton = ({
  text,
  colorClass,
  onClick,
  className = 'w-32 h-12',
  icon,
  disabled = false,
}: RetroButtonProps) => {
  return (
    <button
      type="button"
      onClick={!disabled ? onClick : undefined}
      disabled={disabled}
      className={`relative cursor-pointer group bg-transparent border-none p-0 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      <div className="absolute w-full h-full bg-black rounded-sm translate-x-1.5 translate-y-1.5" />
      <div
        className={`absolute w-full h-full ${colorClass} z-10 rounded-sm flex items-center justify-center gap-2 border-4 border-black transition-transform duration-200 group-hover:translate-x-1.5 group-hover:translate-y-1.5 active:translate-x-1.5 active:translate-y-1.5`}
      >
        {icon && <span className="text-white">{icon}</span>}
        <span className="text-white font-bold font-retro text-xs md:text-sm tracking-widest uppercase">
          {text}
        </span>
      </div>
    </button>
  );
};
