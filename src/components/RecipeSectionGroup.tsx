import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { PlusCircle, XCircle } from 'lucide-react';
import InlineEditable from './InlineEditable';

interface RecipeSectionGroupProps {
  group: { id: string; title: string };
  onGroupNameChange: (groupId: string, oldName: string, newName: string) => void;
  onRemoveGroup: (groupId: string) => void;
  onAddItem: (groupId: string) => void;
  addItemLabel: string;
  groupTitlePlaceholder: string;
  removeGroupAriaLabel: string;
  children?: ReactNode;
}

const RecipeSectionGroup = ({
  group,
  onGroupNameChange,
  onRemoveGroup,
  onAddItem,
  addItemLabel,
  groupTitlePlaceholder,
  removeGroupAriaLabel,
  children,
}: RecipeSectionGroupProps) => {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div className="flex-grow p-3 border rounded-md bg-muted/5">
        <InlineEditable
          value={group.title}
          onSave={(newName) => onGroupNameChange(group.id, group.title, newName)}
          placeholder={groupTitlePlaceholder}
          inputClassName="font-semibold text-base"
          displayClassName="font-semibold text-base mb-2 block"
        />
        {children}
        <Button
          type="button"
          size="icon"
          variant="ghost"
          onClick={() => onAddItem(group.id)}
          className="mt-2"
          aria-label={addItemLabel}
          title={addItemLabel}
        >
          <PlusCircle />
        </Button>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => onRemoveGroup(group.id)}
        aria-label={removeGroupAriaLabel}
        title={removeGroupAriaLabel}
        className="flex-shrink-0 text-destructive"
      >
        <XCircle />
      </Button>
    </div>
  );
};

export default RecipeSectionGroup;
