import { validarEmail } from '../utils/validarEmail';

describe('validarEmail', () => {
  test('returns error when email is empty', () => {
    expect(validarEmail('')).toEqual({
      valido: false,
      error: 'El email es obligatorio',
    });
  });

  test('returns error for invalid email formats', () => {
    expect(validarEmail('invalido')).toEqual({
      valido: false,
      error: 'Ingrese un email válido: ejemplo@gmail.com',
    });
    expect(validarEmail('user@domain')).toEqual({
      valido: false,
      error: 'Ingrese un email válido: ejemplo@gmail.com',
    });
  });

  test('returns valid for standard email addresses', () => {
    expect(validarEmail('cliente@hermanosjota.com.ar')).toEqual({
      valido: true,
      error: '',
    });
  });
});
