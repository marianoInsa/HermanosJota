import React, { useContext } from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { AuthProvider, AuthContext } from '../context/AuthContext';

function makeToken(payload) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${body}.sig`;
}

function AuthConsumer() {
  const { usuario, esAdmin, esEditor, login, loading } = useContext(AuthContext);
  const adminToken = makeToken({
    id: 'a1',
    email: 'admin@test.com',
    rol: 'administrador',
    exp: Math.floor(Date.now() / 1000) + 3600,
  });

  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="email">{usuario?.email || 'none'}</span>
      <span data-testid="admin">{String(esAdmin)}</span>
      <span data-testid="editor">{String(esEditor)}</span>
      <button onClick={() => login(adminToken)}>do-login</button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('initializes unauthenticated when no token exists and updates on login', async () => {
    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(screen.getByTestId('email')).toHaveTextContent('none');
    expect(screen.getByTestId('admin')).toHaveTextContent('false');

    act(() => {
      screen.getByText('do-login').click();
    });

    expect(screen.getByTestId('email')).toHaveTextContent('admin@test.com');
    expect(screen.getByTestId('admin')).toHaveTextContent('true');
    expect(screen.getByTestId('editor')).toHaveTextContent('false');
  });

  test('removes expired token on mount', async () => {
    const expired = makeToken({
      id: 'u1',
      email: 'exp@test.com',
      rol: 'visitante',
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    localStorage.setItem('token', expired);

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(screen.getByTestId('email')).toHaveTextContent('none');
    expect(localStorage.getItem('token')).toBeNull();
  });

  test('removes malformed token on mount', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('token', 'not-a-jwt');

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(screen.getByTestId('email')).toHaveTextContent('none');
    expect(localStorage.getItem('token')).toBeNull();
    spy.mockRestore();
  });
});
