import { useState, useEffect, useRef, type ElementType, type ComponentPropsWithoutRef } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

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
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isEditing) {
      setCurrentValue(value == null ? '' : String(value));
    }
  }, [value, isEditing]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      if (
        'select' in inputRef.current &&
        typeof inputRef.current.select === 'function' &&
        (inputType === 'text' || inputType === 'url' || inputType === 'number')
      ) {
        inputRef.current.select();
      }
    }
  }, [isEditing, inputType]);

  const handleSave = () => {
    const previous = value == null ? '' : String(value);
    if (currentValue !== previous) {
      onSave(currentValue);
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && inputType !== 'textarea') {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      setCurrentValue(value == null ? '' : String(value));
      setIsEditing(false);
    }
  };

  const InputElement = inputType === 'textarea' ? Textarea : Input;

  if (isEditing) {
    return (
      <InputElement
        ref={inputRef as never}
        type={inputType === 'textarea' ? undefined : inputType}
        value={currentValue}
        onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
          setCurrentValue(e.target.value)
        }
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={`p-0 h-auto bg-transparent border-primary border-dashed focus:border-solid focus:ring-1 focus:ring-primary ${inputClassName}`}
        {...(inputType === 'textarea' ? { rows: 2 } : {})}
        {...inputProps}
      />
    );
  }

  return (
    <DisplayComponent
      onClick={() => setIsEditing(true)}
      className={`cursor-pointer hover:bg-muted/30 p-0 rounded min-h-[1.5em] inline-block ${className} ${displayClassName}`}
      title={`Click to edit ${placeholder.toLowerCase()}`}
      {...displayProps}
    >
      {value != null && value !== '' ? (
        value
      ) : (
        <span className="text-muted-foreground italic">{placeholder}</span>
      )}
    </DisplayComponent>
  );
};

export default InlineEditable;
