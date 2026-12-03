import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import ProtectedRoute from '../components/ProtectedRoute';

function renderWithAuth(authValue, adminOnly = false) {
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route path="/" element={<div>Home Publico</div>} />
          <Route
            path="/protected"
            element={
              <ProtectedRoute adminOnly={adminOnly}>
                <div>Contenido Protegido</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('ProtectedRoute', () => {
  test('redirects unauthenticated users to /', () => {
    renderWithAuth({ usuario: null, esAdmin: false, esEditor: false });
    expect(screen.getByText('Home Publico')).toBeInTheDocument();
  });

  test('allows authenticated visitante on standard protected route', () => {
    renderWithAuth({
      usuario: { email: 'v@test.com', rol: 'visitante' },
      esAdmin: false,
      esEditor: false,
    });
    expect(screen.getByText('Contenido Protegido')).toBeInTheDocument();
  });

  test('redirects visitante from adminOnly route to /', () => {
    renderWithAuth(
      {
        usuario: { email: 'v@test.com', rol: 'visitante' },
        esAdmin: false,
        esEditor: false,
      },
      true
    );
    expect(screen.getByText('Home Publico')).toBeInTheDocument();
  });

  test('allows editor and administrador on adminOnly route', () => {
    renderWithAuth(
      {
        usuario: { email: 'e@test.com', rol: 'editor' },
        esAdmin: false,
        esEditor: true,
      },
      true
    );
    expect(screen.getByText('Contenido Protegido')).toBeInTheDocument();
  });
});
