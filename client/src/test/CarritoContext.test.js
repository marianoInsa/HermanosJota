import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { CarritoProvider, useCarrito } from '../context/CarritoContext';
import { cargarCarrito } from '../components/CarritoStorage';

jest.mock('../components/CarritoStorage', () => ({
  cargarCarrito: jest.fn().mockResolvedValue([]),
  guardarCarrito: jest.fn().mockResolvedValue(undefined),
}));

function TestConsumer() {
  const {
    carrito,
    subtotal,
    costoEnvio,
    total,
    faltaParaEnvioGratis,
    bounce,
    agregarProducto,
    sumarCantidad,
    restarCantidad,
    eliminarProducto,
    vaciarCarrito,
  } = useCarrito();

  return (
    <div>
      <span data-testid="count">{carrito.length}</span>
      <span data-testid="qty">{carrito[0]?.cantidad || 0}</span>
      <span data-testid="subtotal">{subtotal}</span>
      <span data-testid="envio">{costoEnvio}</span>
      <span data-testid="total">{total}</span>
      <span data-testid="falta">{faltaParaEnvioGratis}</span>
      <span data-testid="bounce">{String(bounce)}</span>
      <button onClick={() => agregarProducto({ id: 'p1', titulo: 'Silla', Precio: 40000 })}>
        add-40k
      </button>
      <button onClick={() => agregarProducto({ id: 'p2', titulo: 'Mesa', Precio: 99999 })}>
        add-99999
      </button>
      <button onClick={() => agregarProducto({ id: 'p3', titulo: 'Sofa', Precio: 100000 })}>
        add-100k
      </button>
      <button onClick={() => sumarCantidad('p1')}>sumar</button>
      <button onClick={() => restarCantidad('p1')}>restar</button>
      <button onClick={() => eliminarProducto('p1')}>eliminar</button>
      <button onClick={() => vaciarCarrito()}>vaciar</button>
    </div>
  );
}

describe('CarritoContext & @regression shipping rules', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('throws when useCarrito is used outside CarritoProvider', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    function Broken() {
      useCarrito();
      return null;
    }
    expect(() => render(<Broken />)).toThrow(
      'useCarrito debe usarse dentro de un CarritoProvider'
    );
    spy.mockRestore();
  });

  test('supports add, increment, decrement (floor 1), remove, and clear', async () => {
    render(
      <CarritoProvider>
        <TestConsumer />
      </CarritoProvider>
    );

    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('0'));

    await act(async () => {
      screen.getByText('add-40k').click();
    });
    expect(screen.getByTestId('count')).toHaveTextContent('1');
    expect(screen.getByTestId('qty')).toHaveTextContent('1');

    await act(async () => {
      screen.getByText('sumar').click();
    });
    expect(screen.getByTestId('qty')).toHaveTextContent('2');
    expect(screen.getByTestId('subtotal')).toHaveTextContent('80000');

    await act(async () => {
      screen.getByText('restar').click();
    });
    expect(screen.getByTestId('qty')).toHaveTextContent('1');

    await act(async () => {
      screen.getByText('restar').click();
    });
    expect(screen.getByTestId('qty')).toHaveTextContent('1');

    await act(async () => {
      screen.getByText('eliminar').click();
    });
    expect(screen.getByTestId('count')).toHaveTextContent('0');

    await act(async () => {
      screen.getByText('add-40k').click();
    });
    await act(async () => {
      screen.getByText('vaciar').click();
    });
    expect(screen.getByTestId('count')).toHaveTextContent('0');
  });

  test('@regression shipping is $25.000 below $100.000 and $0 at or above $100.000', async () => {
    render(
      <CarritoProvider>
        <TestConsumer />
      </CarritoProvider>
    );

    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('0'));

    await act(async () => {
      screen.getByText('add-99999').click();
    });
    expect(screen.getByTestId('subtotal')).toHaveTextContent('99999');
    expect(screen.getByTestId('envio')).toHaveTextContent('25000');
    expect(screen.getByTestId('total')).toHaveTextContent('124999');
    expect(screen.getByTestId('falta')).toHaveTextContent('1');

    await act(async () => {
      screen.getByText('vaciar').click();
    });
    await act(async () => {
      screen.getByText('add-100k').click();
    });
    expect(screen.getByTestId('subtotal')).toHaveTextContent('100000');
    expect(screen.getByTestId('envio')).toHaveTextContent('0');
    expect(screen.getByTestId('total')).toHaveTextContent('100000');
    expect(screen.getByTestId('falta')).toHaveTextContent('0');
  });

  test('bounce stays false after initial load, turns true on add, and resets after 300ms', async () => {
    jest.useFakeTimers();
    try {
      cargarCarrito.mockResolvedValueOnce([
        { id: 'p0', titulo: 'Banco', Precio: 10000, cantidad: 1 },
      ]);

      render(
        <CarritoProvider>
          <TestConsumer />
        </CarritoProvider>
      );

      await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'));
      expect(screen.getByTestId('bounce')).toHaveTextContent('false');

      await act(async () => {
        screen.getByText('add-40k').click();
      });
      expect(screen.getByTestId('bounce')).toHaveTextContent('true');

      act(() => {
        jest.advanceTimersByTime(300);
      });
      expect(screen.getByTestId('bounce')).toHaveTextContent('false');
    } finally {
      jest.useRealTimers();
    }
  });
});
