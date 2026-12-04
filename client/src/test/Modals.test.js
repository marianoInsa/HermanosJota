import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ModalLogin from '../components/ModalLogin';
import ModalRegister from '../components/ModalRegister';
import ModalForgotPassword from '../components/ModalForgotPassword';

describe('Auth modals state reset on close/reopen', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('ModalLogin resets inputs when closed and reopened', () => {
    const onClose = jest.fn();
    const { rerender } = render(<ModalLogin show={true} onClose={onClose} />);

    fireEvent.change(screen.getByPlaceholderText('Email'), {
      target: { value: 'user@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Contraseña'), {
      target: { value: 'secret123' },
    });

    expect(screen.getByPlaceholderText('Email')).toHaveValue('user@example.com');
    expect(screen.getByPlaceholderText('Contraseña')).toHaveValue('secret123');

    rerender(<ModalLogin show={false} onClose={onClose} />);
    expect(screen.queryByPlaceholderText('Email')).not.toBeInTheDocument();

    rerender(<ModalLogin show={true} onClose={onClose} />);
    expect(screen.getByPlaceholderText('Email')).toHaveValue('');
    expect(screen.getByPlaceholderText('Contraseña')).toHaveValue('');
  });

  test('ModalRegister resets inputs when closed and reopened', () => {
    const onClose = jest.fn();
    const { rerender } = render(<ModalRegister show={true} onClose={onClose} />);

    fireEvent.change(screen.getByPlaceholderText('Nombre Completo'), {
      target: { value: 'Ana Perez' },
    });
    fireEvent.change(screen.getByPlaceholderText('Email'), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Contraseña'), {
      target: { value: 'pass123' },
    });
    fireEvent.change(screen.getByPlaceholderText('Repetir Contraseña'), {
      target: { value: 'pass123' },
    });

    rerender(<ModalRegister show={false} onClose={onClose} />);
    expect(screen.queryByPlaceholderText('Nombre Completo')).not.toBeInTheDocument();

    rerender(<ModalRegister show={true} onClose={onClose} />);
    expect(screen.getByPlaceholderText('Nombre Completo')).toHaveValue('');
    expect(screen.getByPlaceholderText('Email')).toHaveValue('');
    expect(screen.getByPlaceholderText('Contraseña')).toHaveValue('');
    expect(screen.getByPlaceholderText('Repetir Contraseña')).toHaveValue('');
  });

  test('ModalForgotPassword resets inputs when closed and reopened', () => {
    const onClose = jest.fn();
    const { rerender } = render(<ModalForgotPassword show={true} onClose={onClose} />);

    fireEvent.change(screen.getByPlaceholderText('Email registrado'), {
      target: { value: 'forgot@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Nueva contraseña'), {
      target: { value: 'newpass1' },
    });
    fireEvent.change(screen.getByPlaceholderText('Repetir nueva contraseña'), {
      target: { value: 'newpass1' },
    });

    rerender(<ModalForgotPassword show={false} onClose={onClose} />);
    expect(screen.queryByPlaceholderText('Email registrado')).not.toBeInTheDocument();

    rerender(<ModalForgotPassword show={true} onClose={onClose} />);
    expect(screen.getByPlaceholderText('Email registrado')).toHaveValue('');
    expect(screen.getByPlaceholderText('Nueva contraseña')).toHaveValue('');
    expect(screen.getByPlaceholderText('Repetir nueva contraseña')).toHaveValue('');
  });
});
