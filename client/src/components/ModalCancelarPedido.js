import React, { useState, useCallback, useId } from "react";
import "../styles/ModalCancelarPedido.css";
import { useNativeDialog } from "../hooks/useNativeDialog";

function ModalCancelarPedido({ abierto, onClose, onConfirmar }) {
    const [motivo, setMotivo] = useState("");
    const titleId = useId();

    const handleClose = useCallback(() => {
        setMotivo("");
        onClose();
    }, [onClose]);

    const dialogRef = useNativeDialog(abierto, handleClose);
    
    const motivosCancelacion = [
        "No estoy para recibir mi compra",
        "Me arrepentí",
        "Error en el pedido",
        "Quiero modificar mi orden",
        "Otro"
    ];

    if (!abierto) return null;
    
    return (
        <dialog
            ref={dialogRef}
            className="modal-dialog"
            aria-labelledby={titleId}
            {...({ closedby: "any" })}
        >
            <div className="popup-card">
                <h2 id={titleId}>¿Por qué querés cancelar tu pedido?</h2>
                <p>Tu respuesta nos ayuda a mejorar la experiencia de usuario.</p>

                <div className="motivos-lista">
                    {motivosCancelacion.map((m, i) => (
                    <label key={i} className="motivo-item">
                        <input
                        type="radio"
                        name="motivo"
                        value={m}
                        onChange={() => setMotivo(m)}
                        />
                        {m}
                    </label>
                    ))}
                </div>

                <div className="popup-botones">
                    <button
                        type="button"
                        className="btn-confirmar"
                        disabled={!motivo}
                        onClick={() => {
                        onConfirmar(motivo);
                        setMotivo("");
                        }}
                    >
                        Confirmar cancelación
                    </button>

                    <button
                        type="button"
                        autoFocus
                        className="btn-cerrar"
                        onClick={handleClose}
                    >
                        Cerrar
                    </button>
                </div>
            </div>
        </dialog>
    );
}

export default ModalCancelarPedido;
