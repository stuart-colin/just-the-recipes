import { useState } from 'react';
import { toast } from 'sonner';
import { Link2, Lock, Share2 } from 'lucide-react';
import { useCopyLink } from '@/hooks/useCopyLink';
import { shareCookbook, updateCookbookVisibility } from '@/lib/cookbookService';
import { cookbookSharePath, isShareCode } from '@/lib/shareLinks';
import type { Cookbook } from '@/types';
import { Button } from '@/components/ui/button';

interface CookbookShareActionsProps {
  cookbook: Cookbook;
  onUpdated?: (cookbook: Cookbook) => void;
}

/** Chain copies the live share link. Three circles share; that button becomes a lock to make it private. */
export function CookbookShareActions({ cookbook, onUpdated }: CookbookShareActionsProps) {
  const { copyLink } = useCopyLink();
  const [busy, setBusy] = useState(false);
  const shared = cookbook.visibility === 'unlisted';

  const copyShareLink = async () => {
    if (!shared) return;
    setBusy(true);
    try {
      const ready = isShareCode(cookbook.shareId) ? cookbook : await shareCookbook(cookbook);
      if (ready !== cookbook) onUpdated?.(ready);
      const url = `${window.location.origin}${cookbookSharePath(ready)}`;
      const ok = await copyLink(url);
      if (ok) toast.success('Link copied');
      else toast.message(url);
    } catch (err) {
      console.error(err);
      toast.error('Could not copy that share link.');
    } finally {
      setBusy(false);
    }
  };

  const toggleShare = async () => {
    setBusy(true);
    try {
      if (shared) {
        await updateCookbookVisibility(cookbook.id, 'private');
        onUpdated?.({ ...cookbook, visibility: 'private' });
        toast.message('Cookbook is private again.');
        return;
      }
      const next = await shareCookbook(cookbook);
      onUpdated?.(next);
      toast.success('Cookbook shared');
    } catch (err) {
      console.error(err);
      toast.error('Could not change sharing for this cookbook.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {shared && (
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Copy share link"
          title="Copy share link"
          disabled={busy}
          onClick={() => void copyShareLink()}
        >
          <Link2 />
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={shared ? 'Make private' : 'Share cookbook'}
        title={shared ? 'Make private' : 'Share cookbook'}
        disabled={busy}
        onClick={() => void toggleShare()}
      >
        {shared ? <Lock /> : <Share2 />}
      </Button>
    </>
  );
}
