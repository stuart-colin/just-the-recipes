import { useState, useEffect, useRef, type ElementType, type ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/utils';

type InputType = 'text' | 'number' | 'url' | 'textarea';

interface InlineEditableProps {
  value: string | number | null | undefined;
  onSave: (value: string) => void;
  placeholder?: string;
  inputType?: InputType;
  as?: ElementType;
  inputProps?: ComponentPropsWithoutRef<'input'> & ComponentPropsWithoutRef<'textarea'>;
  displayProps?: Record<string, unknown>;
  className?: string;
  inputClassName?: string;
  displayClassName?: string;
}

const InlineEditable = ({
  value,
  onSave,
  placeholder = 'Click to edit',
  inputType = 'text',
  as: DisplayComponent = 'span',
  inputProps = {},
  displayProps = {},
  className = '',
  inputClassName = '',
  displayClassName = '',
}: InlineEditableProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [currentValue, setCurrentValue] = useState<string>(value == null ? '' : String(value));
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const shown = value == null ? '' : String(value);
  const sizer = (isEditing ? currentValue : shown) || placeholder || '\u00a0';

  useEffect(() => {
    if (!isEditing) {
      setCurrentValue(shown);
    }
  }, [shown, isEditing]);

  useEffect(() => {
    if (!isEditing || !inputRef.current) return;
    inputRef.current.focus();
    inputRef.current.select();
  }, [isEditing]);

  const handleSave = () => {
    if (currentValue !== shown) onSave(currentValue);
    setIsEditing(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && inputType !== 'textarea') {
      event.preventDefault();
      handleSave();
    } else if (event.key === 'Escape') {
      setCurrentValue(shown);
      setIsEditing(false);
    }
  };

  return (
    <DisplayComponent
      className={cn('relative inline-block max-w-full align-baseline', className, displayClassName)}
      title={isEditing ? undefined : `Click to edit ${placeholder.toLowerCase()}`}
      {...displayProps}
    >
      <span
        className={cn(
          'whitespace-pre-wrap break-words',
          isEditing && 'invisible',
          !isEditing && 'cursor-text rounded-sm',
          !isEditing && !shown && 'italic text-muted-foreground',
        )}
        onClick={() => setIsEditing(true)}
        aria-hidden={isEditing}
      >
        {sizer}
      </span>
      {isEditing && (
        <textarea
          {...inputProps}
          ref={inputRef}
          value={currentValue}
          rows={1}
          onChange={(event) => {
            const next = event.target.value;
            setCurrentValue(inputType === 'textarea' ? next : next.replace(/\n/g, ''));
          }}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={placeholder}
          style={{ font: 'inherit', letterSpacing: 'inherit', color: 'inherit' }}
          className={cn(
            inputClassName,
            'absolute inset-0 m-0 h-full w-full resize-none overflow-hidden border-0 bg-transparent p-0 whitespace-pre-wrap break-words shadow-none outline outline-1 outline-offset-2 outline-dashed outline-primary',
            'focus-visible:outline-solid placeholder:italic placeholder:text-muted-foreground',
          )}
        />
      )}
    </DisplayComponent>
  );
};

export default InlineEditable;
