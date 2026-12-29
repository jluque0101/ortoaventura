import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { newProfile } from '../src/domain/progression';
import { TeacherAdminPanelModal } from '../src/features/teacher/TeacherAdminPanelModal';
import { DEFAULT_AVATAR } from '../src/ui/avatar-options';

afterEach(cleanup);

const ana = newProfile({ id: 'ana', username: 'ana', name: 'Ana', course: '1º ESO', avatar: DEFAULT_AVATAR });

function renderPanel(onSetStudentPassword: (student: typeof ana, password: string) => Promise<boolean>) {
  const ignore = () => {};
  render(
    <TeacherAdminPanelModal
      students={[ana]}
      onGiveExtraLife={ignore}
      onUnlockNextLevel={ignore}
      onResetDailyBlock={ignore}
      onSetStudentPassword={onSetStudentPassword}
      onDeleteStudent={ignore}
      onRefreshPlayers={ignore}
      isSyncing={false}
      onClose={ignore}
    />,
  );
}

describe('teacher panel: new password', () => {
  it('opens a dialog, refuses a short password, and saves the one the teacher typed', async () => {
    const onSet = vi.fn().mockResolvedValue(true);
    renderPanel(onSet);

    // Pressing the button changes nothing by itself; it only opens the dialog.
    fireEvent.click(screen.getByRole('button', { name: /Nueva clave/ }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('Ana');
    expect(onSet).not.toHaveBeenCalled();

    const input = screen.getByLabelText('Nueva contraseña');
    fireEvent.change(input, { target: { value: 'corta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }));
    expect(await screen.findByText(/al menos 6 caracteres/)).toBeTruthy();
    expect(onSet).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: 'tortuga-azul' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onSet).toHaveBeenCalledWith(ana, 'tortuga-azul');
  });

  it('stays open and says so when the change does not go through', async () => {
    renderPanel(vi.fn().mockResolvedValue(false));

    fireEvent.click(screen.getByRole('button', { name: /Nueva clave/ }));
    fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: 'tortuga-azul' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }));

    expect(await screen.findByText(/No se ha podido cambiar la contraseña/)).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('changes nothing when cancelled', () => {
    const onSet = vi.fn();
    renderPanel(onSet);

    fireEvent.click(screen.getByRole('button', { name: /Nueva clave/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onSet).not.toHaveBeenCalled();
  });
});
