import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import App from '../src/app/App';
import { getQuestionPool } from '../src/content';
import { LocalBackend } from '../src/data/local/LocalBackend';
import { DEFAULT_AVATAR } from '../src/ui/avatar-options';

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe('app', () => {
  it('asks a new visitor to sign in', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'OrtoAventura' })).toBeTruthy();
    expect(await screen.findByText('Tu Nombre de Usuario')).toBeTruthy();
  });

  it('opens the first level for a saved explorer and accepts a correct answer', async () => {
    await new LocalBackend().signUp({
      username: 'ana',
      password: 'secreta',
      name: 'Ana',
      course: '1º ESO',
      avatar: DEFAULT_AVATAR,
      classCode: '',
    });

    render(<App />);
    await screen.findAllByText('Ana');
    fireEvent.click(screen.getByRole('button', { name: /1\. Nombres y apellidos/ }));

    // Whichever question comes first, its correct answer is offered as a button.
    const shown = getQuestionPool(1).find((question) =>
      screen.queryByRole('button', {
        name: question.type === 'error' ? question.errorWord : question.answer,
      }),
    );
    expect(shown).toBeDefined();
    const correct = shown!.type === 'error' ? shown!.errorWord : shown!.answer;
    fireEvent.click(screen.getByRole('button', { name: correct }));
    expect(screen.getByText(shown!.explanation)).toBeTruthy();
  });

  it('keeps the lives already lost when a level is left and reopened', async () => {
    await new LocalBackend().signUp({
      username: 'ana',
      password: 'secreta',
      name: 'Ana',
      course: '1º ESO',
      avatar: DEFAULT_AVATAR,
      classCode: '',
    });
    const openLevel = () => fireEvent.click(screen.getByRole('button', { name: /1\. Nombres y apellidos/ }));
    const lostHearts = () => screen.queryAllByText('🖤').length;

    render(<App />);
    await screen.findAllByText('Ana');
    openLevel();
    expect(lostHearts()).toBe(0);

    const shown = getQuestionPool(1).find(
      (question) => question.type !== 'error' && screen.queryByRole('button', { name: question.answer }),
    );
    if (!shown || shown.type === 'error') throw new Error('expected a choice question first');
    fireEvent.click(screen.getByRole('button', { name: shown.options.find((o) => o !== shown.answer)! }));
    expect(lostHearts()).toBe(1);

    fireEvent.click(screen.getByTitle('Salir al mapa'));
    await waitFor(() => expect(screen.queryByTitle('Salir al mapa')).toBeNull());
    openLevel();
    await waitFor(() => expect(lostHearts()).toBe(1));
  });

  it('switches teacher mode off when the player signs out', async () => {
    await new LocalBackend().signUp({
      username: 'ana',
      password: 'secreta',
      name: 'Ana',
      course: '1º ESO',
      avatar: DEFAULT_AVATAR,
      classCode: '',
    });

    render(<App />);
    await screen.findAllByText('Ana');
    fireEvent.click(screen.getByRole('button', { name: /Modo Docente: OFF/ }));
    fireEvent.change(screen.getByPlaceholderText('Clave docente...'), { target: { value: '2468' } });
    fireEvent.submit(screen.getByPlaceholderText('Clave docente...').closest('form')!);
    expect(await screen.findByRole('button', { name: /Modo Docente: ON/ })).toBeTruthy();

    fireEvent.click(screen.getByTitle('Cerrar sesión / Cambiar usuario'));
    expect(await screen.findByRole('button', { name: /Modo Docente: OFF/ })).toBeTruthy();
  });

  it('shows a life the teacher gives while the player is in a level, and lets them use it', async () => {
    await new LocalBackend().signUp({
      username: 'ana',
      password: 'secreta',
      name: 'Ana',
      course: '1º ESO',
      avatar: DEFAULT_AVATAR,
      classCode: '',
    });
    const lostHearts = () => screen.queryAllByText('🖤').length;

    render(<App />);
    await screen.findAllByText('Ana');
    fireEvent.click(screen.getByRole('button', { name: /1\. Nombres y apellidos/ }));
    const shown = getQuestionPool(1).find(
      (question) => question.type !== 'error' && screen.queryByRole('button', { name: question.answer }),
    );
    if (!shown || shown.type === 'error') throw new Error('expected a choice question first');
    fireEvent.click(screen.getByRole('button', { name: shown.options.find((o) => o !== shown.answer)! }));
    expect(lostHearts()).toBe(1);
    expect(screen.queryByTitle('Usar una vida extra de reserva')).toBeNull();

    // The teacher acts from another device: the saved data changes behind this screen.
    await waitFor(async () =>
      expect((await new LocalBackend().restoreSession())?.attempt?.livesLeft).toBe(2),
    );
    await new LocalBackend().grantExtraLife('ana');
    fireEvent(window, new Event('focus'));

    fireEvent.click(await screen.findByTitle('Usar una vida extra de reserva'));
    expect(lostHearts()).toBe(0);
    await waitFor(async () => {
      const saved = await new LocalBackend().restoreSession();
      expect(saved?.extraLives).toBe(0);
      expect(saved?.attempt?.livesLeft).toBe(3);
    });
    await waitFor(() => expect(screen.queryByTitle('Usar una vida extra de reserva')).toBeNull());
  });
});
