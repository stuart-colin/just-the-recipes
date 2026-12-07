import { useState, type Dispatch, type SetStateAction } from 'react';

export function useDynamicList(initialList: string[] = []) {
  const [list, setList] = useState<string[]>(initialList);
  const [newItem, setNewItem] = useState<string>('');

  const addItem = () => {
    if (newItem.trim()) {
      setList((prev) => [...prev, newItem.trim()]);
      setNewItem('');
    }
  };

  const flushPending = (): string[] => {
    const trimmed = newItem.trim();
    if (!trimmed) return list;
    const next = [...list, trimmed];
    setList(next);
    setNewItem('');
    return next;
  };

  const removeItem = (indexToRemove: number) => {
    setList((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  const updateList = (newList: string[] = []) => {
    setList(newList);
  };

  return {
    list,
    newItem,
    setNewItem: setNewItem as Dispatch<SetStateAction<string>>,
    addItem,
    flushPending,
    removeItem,
    updateList,
  };
}
