import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { User } from 'lucide-react';
import type { User as AuthUser } from 'firebase/auth';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

function googlePhotoUrl(user: AuthUser): string | null {
  const google = user.providerData.find((provider) => provider.providerId === 'google.com');
  return google?.photoURL ?? null;
}

export function AccountMenu({
  user,
  onSignOut,
}: {
  user: AuthUser | null;
  onSignOut: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const photoUrl = user ? googlePhotoUrl(user) : null;
  const [photoFailed, setPhotoFailed] = useState(false);
  const name = user?.displayName || user?.email || 'Account';
  const showEmail = Boolean(user?.email && user.displayName && user.displayName !== user.email);
  const showPhoto = Boolean(photoUrl) && !photoFailed;
  const signInFrom = `${location.pathname}${location.search}`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="relative overflow-hidden rounded-full p-0"
          aria-label={user ? `Account menu for ${name}` : 'Account menu'}
        >
          {showPhoto ? (
            <img
              src={photoUrl ?? undefined}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 size-full object-cover"
              onError={() => setPhotoFailed(true)}
            />
          ) : (
            <User />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {user ? (
          <>
            <DropdownMenuLabel className="font-normal">
              <span className="block truncate font-medium">{name}</span>
              {showEmail && (
                <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                onSignOut();
              }}
            >
              Sign out
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem
            onSelect={() => {
              navigate('/login', { state: { from: signInFrom === '/login' ? '/' : signInFrom } });
            }}
          >
            Sign in
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
