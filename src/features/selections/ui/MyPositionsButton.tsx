import { Button } from '@/shared/ui';

interface MyPositionsButtonProps {
  canEdit: boolean;
  onOpen: () => void;
}

/** Короткая кнопка вместо списка выбранных блюд. */
export function MyPositionsButton({ canEdit, onOpen }: MyPositionsButtonProps) {
  return (
    <Button type="button" variant="secondary" fullWidth onClick={onOpen}>
      {canEdit ? 'Изменить выбор' : 'Мои позиции'}
    </Button>
  );
}
