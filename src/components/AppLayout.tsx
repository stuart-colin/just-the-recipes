import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/ui/button';

export function AppLayout() {
  const { user, signOut } = useAuth();

  return (
    <div className="container mx-auto px-4 py-8">
      <header className="text-center relative">
        <h1
          className="text-5xl mb-2 font-bold"
          style={{
            color: '#49d0ae',
            fontFamily: 'var(--font-cabin-sketch), cursive',
          }}
        >
          <Link to={user ? '/' : '/login'}>Just the Recipes.</Link>
        </h1>
        <p className="text-gray-600 font-sans italic">All of the marshmallow, none of the fluff.</p>
        {user && (
          <div className="absolute top-0 right-0 flex items-center gap-2">
            <span className="text-xs text-muted-foreground hidden sm:inline max-w-[12rem] truncate">
              {user.displayName || user.email}
            </span>
            <Button variant="outline" size="sm" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        )}
      </header>
      <Outlet />
    </div>
  );
}
