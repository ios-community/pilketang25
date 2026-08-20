'use client';

import { RetroButton } from '@pilketang/ui';
import Link from 'next/link';
import { useAuth } from '@/components/provider/AuthProvider';

export const Navbar = () => {
  const { user, logout } = useAuth();

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b-2 border-black">
      <nav className="container mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-10 h-10 bg-navy border-4 border-black flex items-center justify-center shadow-[4px_4px_0px_0px_black]">
            <span className="font-retro text-xl text-white">P</span>
          </div>
          <span className="font-roster text-xl hidden sm:block">PEMIKET 2025</span>
        </Link>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              <Link href="/dashboard">
                <RetroButton text="Dashboard" colorClass="bg-navy" className="w-32 h-12" />
              </Link>
              <RetroButton
                text="Logout"
                colorClass="bg-red"
                onClick={logout}
                className="w-24 h-12"
              />
            </>
          ) : (
            <Link href="/login">
              <RetroButton text="Login" colorClass="bg-green" className="w-24 h-12" />
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
};
